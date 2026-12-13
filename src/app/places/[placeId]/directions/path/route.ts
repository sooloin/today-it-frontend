type Transport = 'walking' | 'transit' | 'driving';

interface Position {
  latitude: number;
  longitude: number;
}

type TransitStepType = 'WALKING' | 'BUS' | 'SUBWAY';

interface TransitRouteSegment {
  type: TransitStepType;
  path: Position[];
  stops: string[];
}

const WALKING_CONNECTOR_THRESHOLD_METERS = 20;

function failure(status: number, code: string) {
  return Response.json({ code }, { status, headers: { 'Cache-Control': 'no-store' } });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 쿼리 파라미터에서 단일 좌표 값을 파싱하고 허용 범위 안의 유한한 숫자인지 검증한다.
 *
 * 동일 키가 중복 전달되거나 공백 / 비숫자 / 범위 밖 값이면 `null`을 반환한다.
 *
 * @param params 요청 URL의 쿼리 파라미터
 * @param key 조회할 파라미터 이름
 * @param min 허용 최솟값
 * @param max 허용 최댓값
 * @returns 검증을 통과한 좌표 값 또는 유효하지 않으면 `null`
 */
function parseCoordinate(params: URLSearchParams, key: string, min: number, max: number) {
  const values = params.getAll(key);
  if (values.length !== 1 || values[0].trim() === '') return null;

  const value = Number(values[0]);
  return Number.isFinite(value) && value >= min && value <= max ? value : null;
}

/**
 * `[longitude, latitude]` 쌍 배열을 좌표 객체로 변환해 `output`에 추가한다.
 *
 * 유효하지 않은 항목과 직전 좌표와 동일한 연속 중복 좌표는 건너뛴다.
 *
 * @param output 좌표를 누적할 경로 배열
 * @param points 업스트림 응답의 `[경도, 위도]` 배열
 */
function appendPointPairs(output: Position[], points: unknown) {
  if (!Array.isArray(points)) return;

  for (const point of points) {
    if (
      !Array.isArray(point) ||
      typeof point[0] !== 'number' ||
      !Number.isFinite(point[0]) ||
      typeof point[1] !== 'number' ||
      !Number.isFinite(point[1])
    ) {
      continue;
    }

    const position = { longitude: point[0], latitude: point[1] };
    const previous = output.at(-1);
    if (
      !previous ||
      previous.latitude !== position.latitude ||
      previous.longitude !== position.longitude
    ) {
      output.push(position);
    }
  }
}

/**
 * `[longitude, latitude, ...]` 순서로 평탄화된 도로 정점 배열을 좌표 객체로 변환해 `output`에 추가한다.
 *
 * 유효하지 않은 쌍과 직전 좌표와 동일한 연속 중복 좌표는 건너뛴다.
 *
 * @param output 좌표를 누적할 경로 배열
 * @param vertexes 자동차 경로 API의 `road.vertexes` 배열
 */
function appendRoadVertexes(output: Position[], vertexes: unknown) {
  if (!Array.isArray(vertexes)) return;

  for (let index = 0; index + 1 < vertexes.length; index += 2) {
    const longitude = vertexes[index];
    const latitude = vertexes[index + 1];
    if (
      typeof longitude !== 'number' ||
      !Number.isFinite(longitude) ||
      typeof latitude !== 'number' ||
      !Number.isFinite(latitude)
    ) {
      continue;
    }

    const previous = output.at(-1);
    if (!previous || previous.latitude !== latitude || previous.longitude !== longitude) {
      output.push({ latitude, longitude });
    }
  }
}

/**
 * 이동수단별 카카오 길찾기 응답 구조에서 지도에 그릴 경로 좌표 목록을 추출한다.
 *
 * - `driving`: `routes[0]`의 `result_code`가 `0`일 때 각 구간 도로의 `vertexes`를 수집한다.
 * - `walking`: `route.legs[].steps[].path.points`에서 좌표를 수집한다.
 * - `transit`: `routes[0].steps[].path.points`에서 좌표를 수집한다.
 *
 * 응답 형식이 맞지 않거나 경로가 없으면 빈 배열을 반환한다.
 *
 * @param transport 이동수단 (`'walking'` / `'transit'` / `'driving'`)
 * @param payload 업스트림 API JSON 응답
 * @returns 추출된 경로 좌표 목록
 */
function extractRoutePath(transport: Transport, payload: unknown): Position[] {
  if (!isRecord(payload)) return [];

  if (transport === 'driving') {
    const routes = payload.routes;
    const route = Array.isArray(routes) ? routes[0] : null;
    if (!isRecord(route) || route.result_code !== 0 || !Array.isArray(route.sections)) return [];

    const output: Position[] = [];
    for (const section of route.sections) {
      if (!isRecord(section) || !Array.isArray(section.roads)) continue;
      for (const road of section.roads) {
        if (isRecord(road)) appendRoadVertexes(output, road.vertexes);
      }
    }
    return output;
  }

  if (transport === 'walking') {
    const route = payload.route;
    if (!isRecord(route) || !Array.isArray(route.legs)) return [];

    const output: Position[] = [];
    for (const leg of route.legs) {
      if (!isRecord(leg) || !Array.isArray(leg.steps)) continue;
      for (const step of leg.steps) {
        if (!isRecord(step) || !isRecord(step.path)) continue;
        appendPointPairs(output, step.path.points);
      }
    }
    return output;
  }

  const routes = payload.routes;
  const route = Array.isArray(routes) ? routes[0] : null;
  if (!isRecord(route) || !Array.isArray(route.steps)) return [];

  const output: Position[] = [];
  for (const step of route.steps) {
    if (!isRecord(step) || !isRecord(step.path)) continue;
    appendPointPairs(output, step.path.points);
  }
  return output;
}

/**
 * 대중교통 경로의 step을 종류 / 좌표 / 정류장 이름을 가진 독립 구간으로 변환한다.
 * 좌표 정보가 없는 step도 종류와 정류장 정보를 보존해 반환한다.
 *
 * @param payload 카카오 대중교통 경로 API JSON 응답
 * @returns 첫 번째 경로의 구간 목록 또는 응답 형식이 맞지 않으면 빈 배열
 */
function extractTransitSegments(payload: unknown): TransitRouteSegment[] {
  if (!isRecord(payload) || !Array.isArray(payload.routes)) return [];

  const route = payload.routes[0];
  if (!isRecord(route) || !Array.isArray(route.steps)) return [];

  const segments: TransitRouteSegment[] = [];
  for (const step of route.steps) {
    if (!isRecord(step) || !isRecord(step.properties)) continue;

    const type = step.properties.type;
    if (type !== 'WALKING' && type !== 'BUS' && type !== 'SUBWAY') continue;

    const path: Position[] = [];
    if (isRecord(step.path)) appendPointPairs(path, step.path.points);

    const stops = Array.isArray(step.properties.stops)
      ? step.properties.stops.flatMap((stop) =>
          isRecord(stop) && typeof stop.name === 'string' ? [stop.name] : [],
        )
      : [];

    segments.push({ type, path, stops });
  }

  return segments;
}

/**
 * API의 대중교통 구간과 출발지 / 도착지 사이에서 빠진 도보 경로를 채운다.
 *
 * 응답에 있는 환승 도보는 유지하고, 좌표 간격이 20m보다 큰 누락 구간만 도보 API로 조회한다.
 * 조회한 연결 도보 경로 중 하나라도 좌표가 2개 미만이면 `null`을 반환한다.
 */
async function completeTransitWalkingSegments(
  segments: TransitRouteSegment[],
  origin: Position,
  destination: Position,
  key: string,
  request: Request,
): Promise<TransitRouteSegment[] | null> {
  if (segments.length === 0) return segments;

  const connectors = new Map<number, Promise<Position[]>>();
  const firstPathIndex = segments.findIndex((segment) => segment.path.length > 1);
  if (firstPathIndex >= 0) {
    const firstPathSegment = segments[firstPathIndex];
    if (getDistanceMeters(origin, firstPathSegment.path[0]) > WALKING_CONNECTOR_THRESHOLD_METERS) {
      const existingWalkingIndex = segments
        .slice(0, firstPathIndex)
        .findIndex((segment) => segment.type === 'WALKING');
      const connectorIndex = existingWalkingIndex >= 0 ? existingWalkingIndex : firstPathIndex;
      connectors.set(
        connectorIndex,
        fetchWalkingPath(origin, firstPathSegment.path[0], key, request),
      );
    }
  }

  let previousPathIndex = -1;
  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index];
    if (segment.path.length < 2) continue;

    if (previousPathIndex >= 0) {
      const previous = segments[previousPathIndex];
      const gap = getDistanceMeters(previous.path.at(-1)!, segment.path[0]);

      if (gap > WALKING_CONNECTOR_THRESHOLD_METERS) {
        const emptyWalkingOffset = segments
          .slice(previousPathIndex + 1, index)
          .findIndex((candidate) => candidate.type === 'WALKING');
        const connectorIndex =
          emptyWalkingOffset >= 0 ? previousPathIndex + 1 + emptyWalkingOffset : index;
        connectors.set(
          connectorIndex,
          fetchWalkingPath(previous.path.at(-1)!, segment.path[0], key, request),
        );
      }
    }

    previousPathIndex = index;
  }

  const lastPathIndex = segments.findLastIndex((segment) => segment.path.length > 1);
  if (lastPathIndex >= 0) {
    const lastPathSegment = segments[lastPathIndex];
    if (
      getDistanceMeters(lastPathSegment.path.at(-1)!, destination) >
      WALKING_CONNECTOR_THRESHOLD_METERS
    ) {
      const existingWalkingIndex = segments
        .slice(lastPathIndex + 1)
        .findIndex((segment) => segment.type === 'WALKING');
      const connectorIndex =
        existingWalkingIndex >= 0 ? lastPathIndex + 1 + existingWalkingIndex : segments.length;
      connectors.set(
        connectorIndex,
        fetchWalkingPath(lastPathSegment.path.at(-1)!, destination, key, request),
      );
    }
  }

  if (connectors.size === 0) return segments;

  const connectorPaths = new Map(
    await Promise.all([...connectors].map(async ([index, path]) => [index, await path] as const)),
  );
  if ([...connectorPaths.values()].some((path) => path.length < 2)) return null;

  const completed: TransitRouteSegment[] = [];
  for (let index = 0; index <= segments.length; index += 1) {
    const connectorPath = connectorPaths.get(index);
    if (connectorPath && connectorPath.length > 1) {
      const existingSegment = segments[index];
      if (existingSegment?.type === 'WALKING' && existingSegment.path.length < 2) {
        completed.push({ ...existingSegment, path: connectorPath });
      } else {
        completed.push({ type: 'WALKING', path: connectorPath, stops: [] });
      }
    }

    if (index < segments.length) completed.push(segments[index]);
  }

  return completed;
}

/** 두 위경도 좌표 사이의 대략적인 지표 거리를 미터 단위로 계산한다. */
function getDistanceMeters(first: Position, second: Position): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = radians(second.latitude - first.latitude);
  const longitudeDelta = radians(second.longitude - first.longitude);
  const latitudeStart = radians(first.latitude);
  const latitudeEnd = radians(second.latitude);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(latitudeStart) * Math.cos(latitudeEnd) * Math.sin(longitudeDelta / 2) ** 2;

  return 6_371_000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

/** 카카오 도보 경로 API에서 두 지점 사이의 실제 도보 경로를 조회한다. */
async function fetchWalkingPath(
  origin: Position,
  destination: Position,
  key: string,
  request: Request,
): Promise<Position[]> {
  try {
    const response = await fetch(createRouteUrl('walking', origin, destination), {
      headers: { Authorization: `KakaoAK ${key}` },
      cache: 'no-store',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]),
    });
    if (!response.ok) return [];
    return extractRoutePath('walking', await response.json());
  } catch (error) {
    if (request.signal.aborted) throw error;
    return [];
  }
}

/**
 * 이동수단별 카카오 길찾기 응답 구조에서 예상 소요 시간(초)을 추출한다.
 *
 * - `driving`: `routes[0].summary.duration`에서 초 단위 소요 시간을 읽는다.
 * - `walking`: `route.properties.totalTime`에서 초 단위 소요 시간을 읽는다.
 * - `transit`: `routes[0].properties.totalTime`에서 초 단위 소요 시간을 읽는다.
 *
 * 값이 없거나 0 이상의 유한한 숫자가 아니면 `null`을 반환한다.
 *
 * @param transport 이동수단 (`'walking'` / `'transit'` / `'driving'`)
 * @param payload 업스트림 API JSON 응답
 * @returns 추출된 예상 소요 시간(초) 또는 유효하지 않으면 `null`
 */
function extractRouteDurationSeconds(transport: Transport, payload: unknown): number | null {
  if (!isRecord(payload)) return null;

  let duration: unknown;
  if (transport === 'driving') {
    const routes = payload.routes;
    const route = Array.isArray(routes) ? routes[0] : null;
    const summary = isRecord(route) ? route.summary : null;
    duration = isRecord(summary) ? summary.duration : null;
  } else {
    const routes = payload.routes;
    const route =
      transport === 'walking' ? payload.route : Array.isArray(routes) ? routes[0] : null;
    const properties = isRecord(route) ? route.properties : null;
    duration = isRecord(properties) ? properties.totalTime : null;
  }

  return typeof duration === 'number' && Number.isFinite(duration) && duration >= 0
    ? duration
    : null;
}

/**
 * 이동수단에 맞는 카카오 길찾기 업스트림 API 요청 URL을 생성한다.
 *
 * `driving`은 카카오모빌리티 자동차 길찾기 API에 `경도,위도` 형식의 `origin` / `destination`과 상세 경로 옵션을 설정하고, `walking` / `transit`은 카카오 라우팅 API에 `start_x` / `start_y` / `end_x` / `end_y` 파라미터를 설정한다.
 *
 * @param transport 이동수단 (`'walking'` / `'transit'` / `'driving'`)
 * @param origin 출발지 좌표
 * @param destination 도착지 좌표
 * @returns 쿼리 파라미터가 설정된 업스트림 요청 URL
 */
function createRouteUrl(transport: Transport, origin: Position, destination: Position) {
  if (transport === 'driving') {
    const url = new URL('https://apis-navi.kakaomobility.com/v1/directions');
    url.searchParams.set('origin', `${origin.longitude},${origin.latitude}`);
    url.searchParams.set('destination', `${destination.longitude},${destination.latitude}`);
    url.searchParams.set('summary', 'false');
    url.searchParams.set('alternatives', 'false');
    return url;
  }

  const url = new URL(
    transport === 'walking'
      ? 'https://dapi.kakao.com/v2/routing/walk'
      : 'https://dapi.kakao.com/v2/routing/publictraffic',
  );
  url.searchParams.set('start_x', String(origin.longitude));
  url.searchParams.set('start_y', String(origin.latitude));
  url.searchParams.set('end_x', String(destination.longitude));
  url.searchParams.set('end_y', String(destination.latitude));
  return url;
}

/**
 * 카카오 길찾기 API에서 실제 경로 좌표(`path`)와 예상 소요 시간(`durationSeconds`, 초)을 조회하고, 대중교통은 구간별 종류 / 좌표 / 정류장 정보(`segments`)도 반환한다.
 *
 * 인증 키는 서버 환경변수(`KAKAO_REST_API_KEY`)에서만 읽고, 필요한 경로 정보 외의 업스트림 응답은 클라이언트에 전달하지 않는다. 도보 / 자동차의 `segments`는 빈 배열이다.
 * 요청 파라미터가 유효하지 않으면 400, 인증 키가 없으면 503, 추출된 좌표가 2개 미만이면 404, 업스트림 오류나 10초 타임아웃 시 502(429 응답은 429)를 `no-store`로 반환한다.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const transportValues = params.getAll('transport');
  const transport = transportValues[0];
  if (
    transportValues.length !== 1 ||
    (transport !== 'walking' && transport !== 'transit' && transport !== 'driving')
  ) {
    return failure(400, 'INVALID_ROUTE_REQUEST');
  }

  const origin = {
    latitude: parseCoordinate(params, 'originLatitude', -90, 90),
    longitude: parseCoordinate(params, 'originLongitude', -180, 180),
  };
  const destination = {
    latitude: parseCoordinate(params, 'destinationLatitude', -90, 90),
    longitude: parseCoordinate(params, 'destinationLongitude', -180, 180),
  };
  if (
    origin.latitude === null ||
    origin.longitude === null ||
    destination.latitude === null ||
    destination.longitude === null
  ) {
    return failure(400, 'INVALID_ROUTE_REQUEST');
  }

  const originPosition: Position = {
    latitude: origin.latitude,
    longitude: origin.longitude,
  };
  const destinationPosition: Position = {
    latitude: destination.latitude,
    longitude: destination.longitude,
  };

  const key = process.env.KAKAO_REST_API_KEY;
  if (!key) return failure(503, 'ROUTE_UNAVAILABLE');

  try {
    const response = await fetch(createRouteUrl(transport, originPosition, destinationPosition), {
      headers: { Authorization: `KakaoAK ${key}` },
      cache: 'no-store',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]),
    });
    if (!response.ok) return failure(response.status === 429 ? 429 : 502, 'ROUTE_FAILED');

    const payload: unknown = await response.json();
    const durationSeconds = extractRouteDurationSeconds(transport, payload);
    let segments = transport === 'transit' ? extractTransitSegments(payload) : [];
    if (transport === 'transit') {
      const completedSegments = await completeTransitWalkingSegments(
        segments,
        originPosition,
        destinationPosition,
        key,
        request,
      );
      if (!completedSegments) return failure(502, 'ROUTE_FAILED');
      segments = completedSegments;
    }
    const path =
      transport === 'transit'
        ? segments.flatMap((segment) => segment.path)
        : extractRoutePath(transport, payload);
    if (path.length < 2) return failure(404, 'ROUTE_NOT_FOUND');

    return Response.json(
      { path, durationSeconds, segments },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return failure(502, 'ROUTE_FAILED');
  }
}
