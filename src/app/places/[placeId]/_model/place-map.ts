import type { KakaoMapPosition } from '@/shared/lib';

export type PlaceMapScreen = 'map' | 'directions';
export type PlaceMapTransport = 'walking' | 'transit' | 'driving';

export interface PlaceMapRouteState {
  destination: KakaoMapPosition;
  origin: KakaoMapPosition | null;
  transport: PlaceMapTransport;
  originLabel?: string;
}

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * 쿼리 파라미터가 단일 문자열일 때만 값을 반환한다.
 *
 * 배열로 전달된 중복 파라미터는 무시하고 `undefined`를 반환한다.
 *
 * @param value URL 쿼리 파라미터 원시 값
 * @returns 단일 문자열 값 또는 배열 / 미정의 시 `undefined`
 */
function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? undefined : value;
}

/**
 * 위도 / 경도 문자열 쌍을 검증해 좌표 객체로 변환한다.
 *
 * 빈 문자열이거나 유한한 숫자가 아니거나 위도(-90~90) / 경도(-180~180) 범위를 벗어나면 `null`을 반환한다.
 *
 * @param latitude 위도 문자열
 * @param longitude 경도 문자열
 * @returns 검증을 통과한 좌표 객체 또는 유효하지 않을 때 `null`
 */
function parseCoordinate(latitude: string | undefined, longitude: string | undefined) {
  if (
    latitude === undefined ||
    longitude === undefined ||
    latitude.trim() === '' ||
    longitude.trim() === ''
  ) {
    return null;
  }

  const parsedLatitude = Number(latitude);
  const parsedLongitude = Number(longitude);
  if (
    !Number.isFinite(parsedLatitude) ||
    !Number.isFinite(parsedLongitude) ||
    parsedLatitude < -90 ||
    parsedLatitude > 90 ||
    parsedLongitude < -180 ||
    parsedLongitude > 180
  ) {
    return null;
  }

  return { latitude: parsedLatitude, longitude: parsedLongitude };
}

/**
 * 장소 지도 또는 길찾기 화면으로 이동하는 경로와 쿼리 문자열을 생성한다.
 *
 * 도착지 좌표를 쿼리에 포함하며, `screen`이 `directions`이면 기본 이동수단 `walking`을 함께 설정한다.
 *
 * @param placeId 대상 장소 식별자
 * @param destination 쿼리에 포함할 도착지 좌표
 * @param screen 이동할 화면 종류 (`'map'` 또는 `'directions'`)
 * @returns 쿼리 문자열이 포함된 장소 지도 또는 길찾기 경로
 */
export function getPlaceMapHref(
  placeId: string,
  destination: KakaoMapPosition,
  screen: PlaceMapScreen,
) {
  const query = new URLSearchParams({
    destinationLatitude: String(destination.latitude),
    destinationLongitude: String(destination.longitude),
  });

  if (screen === 'directions') query.set('transport', 'walking');

  return `/places/${encodeURIComponent(placeId)}/${screen}?${query.toString()}`;
}

/**
 * URL 쿼리 파라미터와 장소 기본 좌표로 지도 / 길찾기 화면의 초기 경로 상태를 계산한다.
 *
 * 쿼리의 도착지 좌표는 `placeLocation`과 정확히 일치할 때만 채택하고, 출발지 좌표가 유효하지 않으면 `null`, 이동수단이 허용값이 아니면 `walking`으로 보정한다.
 * `originLabel`은 유효한 출발지 좌표가 있고 공백 제거 후 200자 이하일 때만 결과에 포함한다.
 *
 * @param params URL 쿼리 파라미터 객체
 * @param placeLocation 기준이 되는 장소 기본 좌표
 * @returns 정규화된 도착지 / 출발지 / 이동수단 / 출발지 라벨 상태
 */
export function getPlaceMapRouteState(
  params: SearchParams,
  placeLocation: KakaoMapPosition,
): PlaceMapRouteState {
  const requestedDestination = parseCoordinate(
    firstParam(params.destinationLatitude),
    firstParam(params.destinationLongitude),
  );
  const destination =
    requestedDestination !== null &&
    requestedDestination.latitude === placeLocation.latitude &&
    requestedDestination.longitude === placeLocation.longitude
      ? requestedDestination
      : placeLocation;
  const origin = parseCoordinate(
    firstParam(params.originLatitude),
    firstParam(params.originLongitude),
  );
  const transportParam = firstParam(params.transport);
  const transport: PlaceMapTransport =
    transportParam === 'transit' || transportParam === 'driving' ? transportParam : 'walking';

  const label = firstParam(params.originLabel)?.trim();
  const originLabel = origin && label && label.length <= 200 ? label : undefined;
  return { destination, origin, transport, ...(originLabel ? { originLabel } : {}) };
}

/**
 * 선택한 출발지 좌표와 라벨을 반영한 길찾기 경로와 쿼리 문자열을 생성한다.
 *
 * 현재 `state`의 도착지 좌표와 이동수단을 유지한 채 `originLatitude` / `originLongitude` / `originLabel` 파라미터를 설정한다.
 *
 * @param placeId 대상 장소 식별자
 * @param state 도착지 좌표와 이동수단을 포함한 현재 경로 상태
 * @param origin 선택한 출발지의 좌표와 표시 라벨
 * @returns 출발지 정보가 반영된 길찾기 경로 문자열
 */
export function getSelectedOriginHref(
  placeId: string,
  state: PlaceMapRouteState,
  origin: KakaoMapPosition & { label: string },
) {
  const url = new URL(
    getPlaceMapHref(placeId, state.destination, 'directions'),
    'https://todayit.local',
  );
  url.searchParams.set('transport', state.transport);
  url.searchParams.set('originLatitude', String(origin.latitude));
  url.searchParams.set('originLongitude', String(origin.longitude));
  url.searchParams.set('originLabel', origin.label);
  return `${url.pathname}?${url.searchParams.toString()}`;
}
