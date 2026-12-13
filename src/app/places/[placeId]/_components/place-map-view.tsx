'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

import { TopHeader } from '@/app/_components/top-header';
import type { KakaoMapPosition } from '@/shared/lib';
import {
  Button,
  ButtonLink,
  Icon,
  KakaoMap,
  type KakaoMapPlaceMarker,
  type KakaoMapRouteSegment,
} from '@/shared/ui';

import type { PlaceDetail } from '../_model/place-detail';
import {
  getPlaceMapHref,
  getPlaceMapRouteState,
  getSelectedOriginHref,
  type PlaceMapRouteState,
  type PlaceMapScreen,
  type PlaceMapTransport,
} from '../_model/place-map';
import { OriginAddressSearch } from './origin-address-search';

interface PlaceMapViewProps {
  /** 지도와 정보 패널에 표시할 장소 상세 정보 */
  place: PlaceDetail;
  /** 표시할 화면 모드 (`'map'` 또는 `'directions'`) */
  screen: PlaceMapScreen;
  /** 서버에서 계산한 초기 도착지 / 출발지 / 이동수단 상태 */
  routeState: PlaceMapRouteState;
}

type OriginStatus = 'loading' | 'ready' | 'unavailable';
type OriginSource = 'selected' | 'current' | null;
type TransitStepType = 'WALKING' | 'BUS' | 'SUBWAY';

interface DirectionsPathSegment {
  type: TransitStepType;
  path: KakaoMapPosition[];
  stops: string[];
}

interface DirectionsPathResponse {
  path: KakaoMapPosition[];
  durationSeconds: number | null;
  segments: DirectionsPathSegment[];
}

const EMPTY_ROUTE_PATH: KakaoMapPosition[] = [];
const TRANSIT_STEP_COLORS: Record<TransitStepType, string> = {
  WALKING: '#16A34A',
  BUS: '#2386B8',
  SUBWAY: '#8B5CF6',
};

interface PlacePanelProps {
  /** 패널에 표시할 장소 상세 정보 */
  place: PlaceDetail;
  /** 길찾기 링크 생성에 사용할 도착지 포함 경로 상태 */
  routeState: PlaceMapRouteState;
}

interface DirectionsPanelProps {
  /** 현재 적용된 출발지 출처 (`'selected'` / `'current'` / `null`) */
  originSource: OriginSource;
  /** 출발지 위치 조회 상태 (`'loading'` / `'ready'` / `'unavailable'`) */
  originStatus: OriginStatus;
  /** 도착지로 표시할 장소 상세 정보 */
  place: PlaceDetail;
  /** 출발지 / 도착지 / 이동수단을 담은 현재 경로 상태 */
  routeState: PlaceMapRouteState;
  /** 이동수단을 변경할 때 호출되는 콜백 */
  onTransportChange: (transport: PlaceMapTransport) => void;
  /** 이동수단별 경로 API 소요 시간(초) */
  routeDurations: Partial<Record<PlaceMapTransport, number | null | undefined>>;
  /** 지도에서 출발지를 선택할 때 호출되는 콜백 */
  onMapPick: () => void;
}

interface RouteLocationProps {
  /** 출발 또는 도착 구분 라벨 */
  label: string;
  /** 위치 이름 또는 상태 문구 */
  value: string;
}

interface TransportChipProps {
  /** 칩에 표시할 이동수단 이름 */
  children: string;
  /** 현재 선택된 이동수단 여부 */
  selected: boolean;
  /** 경로 API가 반환한 소요 시간(초) */
  durationSeconds?: number | null;
  /** 이 이동수단을 선택할 때 호출되는 콜백 */
  onSelect: () => void;
}

interface MapPickPanelProps {
  /** 선택 모드를 취소하고 길찾기 패널로 돌아갈 때 호출되는 콜백 */
  onBack: () => void;
  /** 지도 중앙 좌표를 출발지로 확정할 때 호출되는 콜백 */
  onConfirm: () => void;
}

/**
 * 장소 지도 화면과 길찾기 진입 화면을 렌더링하는 PlaceMapView 컴포넌트입니다.
 *
 * `screen` 값에 따라 장소 정보 패널 또는 길찾기 패널을 지도 위에 표시하며, 길찾기 화면에서 출발지가 전달되지 않은 경우 브라우저 위치 정보로 현재 위치를 조회합니다.
 * 출발지가 확정되면 도보 / 대중교통 / 자동차 세 이동수단의 경로 API를 조회해 선택된 이동수단의 경로(대중교통은 구간별 색상)와 로딩 / 오류 상태를 지도에 표시하고 각 이동수단의 예상 소요 시간을 패널에 전달하며, 지도에서 출발지를 확정하거나 이동수단을 변경하면 URL 쿼리에 반영합니다.
 */
export function PlaceMapView({ place, screen, routeState: initialRouteState }: PlaceMapViewProps) {
  const searchParams = useSearchParams();
  const queryKey = searchParams.toString();
  const routeState = useMemo(() => {
    const query = new URLSearchParams(queryKey);
    const params = Object.fromEntries(
      [...query.keys()].map((key) => {
        const values = query.getAll(key);
        return [key, values.length === 1 ? values[0] : values];
      }),
    );
    return getPlaceMapRouteState(params, initialRouteState.destination);
  }, [queryKey, initialRouteState.destination]);
  const isDirections = screen === 'directions';
  const [currentOrigin, setCurrentOrigin] = useState<PlaceMapRouteState['origin']>(null);
  const [currentStatus, setCurrentStatus] = useState<OriginStatus>('loading');
  const [isPickingOrigin, setIsPickingOrigin] = useState(false);
  const [mapCenter, setMapCenter] = useState(routeState.destination);
  const [pickCenter, setPickCenter] = useState(routeState.destination);
  const hasSelectedOrigin = routeState.origin !== null;
  const origin = routeState.origin ?? currentOrigin;
  const originStatus = hasSelectedOrigin ? 'ready' : currentStatus;
  const originSource: OriginSource = hasSelectedOrigin
    ? 'selected'
    : currentOrigin
      ? 'current'
      : null;
  const markers = useMemo<KakaoMapPlaceMarker[]>(() => {
    if (isPickingOrigin) return [];

    const placeMarker: KakaoMapPlaceMarker = {
      id: place.id,
      title: place.name,
      variant: isDirections ? 'destination' : 'pill',
      ...routeState.destination,
    };

    const originMarker = origin
      ? {
          id: 'origin',
          title: routeState.originLabel ?? getOriginLabel(originSource, originStatus),
          variant: 'origin' as const,
          ...origin,
        }
      : null;

    return originMarker ? [originMarker, placeMarker] : [placeMarker];
  }, [
    isDirections,
    isPickingOrigin,
    origin,
    originSource,
    originStatus,
    place.id,
    place.name,
    routeState.destination,
    routeState.originLabel,
  ]);
  const routeOrigin = isDirections && !isPickingOrigin ? origin : null;
  const walking = useTransportRoute(place.id, routeOrigin, routeState.destination, 'walking');
  const transit = useTransportRoute(place.id, routeOrigin, routeState.destination, 'transit');
  const driving = useTransportRoute(place.id, routeOrigin, routeState.destination, 'driving');
  const selectedRoute = { walking, transit, driving }[routeState.transport];
  const routePath = selectedRoute.result?.path ?? EMPTY_ROUTE_PATH;
  const routeDurations = {
    walking: walking.result?.durationSeconds,
    transit: transit.result?.durationSeconds,
    driving: driving.result?.durationSeconds,
  };
  const mapRouteSegments = useMemo<KakaoMapRouteSegment[] | undefined>(
    () =>
      routeState.transport === 'transit'
        ? transit.result?.segments.map(({ type, path }) => ({
            path,
            strokeColor: TRANSIT_STEP_COLORS[type],
          }))
        : undefined,
    [transit.result?.segments, routeState.transport],
  );
  const routeStatus = selectedRoute.status;

  useEffect(() => {
    if (!isDirections || hasSelectedOrigin) return;
    let active = true;

    const requestId = window.setTimeout(() => {
      if (!navigator.geolocation) {
        if (active) setCurrentStatus('unavailable');
        return;
      }

      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          if (!active) return;
          setCurrentOrigin({ latitude: coords.latitude, longitude: coords.longitude });
          setCurrentStatus('ready');
        },
        () => {
          if (!active) return;
          setCurrentOrigin(null);
          setCurrentStatus('unavailable');
        },
        { enableHighAccuracy: false, maximumAge: 0, timeout: 10_000 },
      );
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(requestId);
    };
  }, [isDirections, hasSelectedOrigin]);

  function startMapPick() {
    setPickCenter(mapCenter);
    setIsPickingOrigin(true);
  }

  function confirmMapPick() {
    window.history.pushState(
      null,
      '',
      getSelectedOriginHref(place.id, routeState, {
        ...pickCenter,
        label: '지도에서 선택한 위치',
      }),
    );
    setMapCenter(pickCenter);
    setIsPickingOrigin(false);
  }

  function handleMapCenterChange(center: PlaceMapRouteState['destination']) {
    setMapCenter(center);
    if (isPickingOrigin) setPickCenter(center);
  }

  function handleTransportChange(transport: PlaceMapTransport) {
    const params = new URLSearchParams(queryKey);
    params.set('transport', transport);
    window.history.pushState(null, '', `?${params.toString()}`);
  }

  // 일반 지도는 드래그한 위치를 SDK가 유지하고 길찾기에서만 출발지 선택용 좌표를 저장한다.
  const center = !isDirections ? routeState.destination : isPickingOrigin ? pickCenter : mapCenter;
  const panOffset = useMemo(() => (isDirections ? undefined : { x: -240, y: 0 }), [isDirections]);

  return (
    <div className="[--spacing-header-height:64px] [--td-size-header-height:64px]">
      <TopHeader navigation="none" showSearchArea={false} />
      <main className="relative h-[calc(100dvh-var(--spacing-header-height))] min-h-[360px] w-full">
        <KakaoMap
          center={center}
          className="h-full !min-h-0 w-full rounded-none"
          label={
            isPickingOrigin
              ? '출발지 지도 선택'
              : isDirections
                ? `${place.name} 길찾기 지도`
                : `${place.name} 지도`
          }
          markers={markers}
          onCenterChange={isDirections ? handleMapCenterChange : undefined}
          panOffset={panOffset}
          routePath={routePath}
          routeSegments={mapRouteSegments}
          showZoomControls
        />
        {isDirections && routeStatus === 'loading' ? (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-x-16 bottom-16 z-10 flex justify-center"
            role="status"
          >
            <p className="rounded-full bg-surface-default px-16 py-8 text-body-b3 text-text-secondary shadow-[0_8px_24px_rgba(0,0,0,0.16)]">
              경로를 불러오는 중이에요.
            </p>
          </div>
        ) : null}
        {isDirections && routeStatus === 'error' ? (
          <div
            aria-live="assertive"
            className="absolute inset-x-16 bottom-16 z-10 flex items-center justify-center gap-12 rounded-full bg-surface-default px-16 py-8 text-body-b3 text-text-secondary shadow-[0_8px_24px_rgba(0,0,0,0.16)]"
            role="alert"
          >
            <p>경로를 불러오지 못했어요.</p>
            <button
              className="shrink-0 font-medium text-text-brand underline underline-offset-2"
              onClick={selectedRoute.retry}
              type="button"
            >
              다시 시도
            </button>
          </div>
        ) : null}
        {isPickingOrigin ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 z-[5] h-24 w-24 -translate-x-1/2 -translate-y-1/2"
          >
            <Image
              alt=""
              className="absolute top-[-16px] left-[-24px] h-[72px] w-[72px] max-w-none"
              height={72}
              src="/images/map/origin-dot.svg"
              unoptimized
              width={72}
            />
          </div>
        ) : null}
        <aside
          aria-label={isDirections ? '길찾기 정보' : '장소 정보'}
          className={`absolute inset-x-16 top-16 z-10 max-h-[calc(100%-32px)] overflow-y-auto rounded-2xl bg-surface-default p-24 sm:inset-x-auto sm:left-48 sm:w-[440px] ${
            isDirections
              ? 'border border-border-default shadow-[0_8px_12px_rgba(0,0,0,0.16)]'
              : 'shadow-lg ring-1 ring-border-default ring-inset'
          }`}
        >
          {isDirections && isPickingOrigin ? (
            <MapPickPanel onBack={() => setIsPickingOrigin(false)} onConfirm={confirmMapPick} />
          ) : isDirections ? (
            <DirectionsPanel
              originSource={originSource}
              originStatus={originStatus}
              onMapPick={startMapPick}
              onTransportChange={handleTransportChange}
              place={place}
              routeDurations={routeDurations}
              routeState={routeState}
            />
          ) : (
            <PlacePanel place={place} routeState={routeState} />
          )}
        </aside>
      </main>
    </div>
  );
}

// 이동수단별로 요청과 재시도를 분리해 다른 경로의 결과와 진행 중인 요청을 유지한다.
function useTransportRoute(
  placeId: string,
  origin: KakaoMapPosition | null,
  destination: KakaoMapPosition,
  transport: PlaceMapTransport,
) {
  const [attempt, setAttempt] = useState(0);
  const [response, setResponse] = useState<{
    url: string;
    attempt: number;
    result: DirectionsPathResponse | null;
  } | null>(null);

  const query =
    origin &&
    new URLSearchParams({
      transport,
      originLatitude: String(origin.latitude),
      originLongitude: String(origin.longitude),
      destinationLatitude: String(destination.latitude),
      destinationLongitude: String(destination.longitude),
    });
  const url = query && `/places/${encodeURIComponent(placeId)}/directions/path?${query}`;

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const { signal } = controller;

    async function load(requestUrl: string) {
      try {
        const res = await fetch(requestUrl, { signal });
        const result: unknown = await res.json();
        if (!res.ok || !isDirectionsPathResponse(result))
          throw new Error('경로를 불러오지 못했습니다.');
        if (!signal.aborted) setResponse({ url: requestUrl, attempt, result });
      } catch {
        if (!signal.aborted) setResponse({ url: requestUrl, attempt, result: null });
      }
    }

    void load(url);
    return () => controller.abort();
  }, [url, attempt]);

  const current = response?.url === url && response?.attempt === attempt ? response : null;
  return {
    status: !url ? 'idle' : !current ? 'loading' : current.result ? 'ready' : 'error',
    result: current?.result,
    retry: () => setAttempt((value) => value + 1),
  };
}

/**
 * 경로 API 응답이 좌표 목록(`path`) / 유효한 소요 시간(`durationSeconds`) / 이동 종류와 좌표 / 정류장 이름을 담은 구간 목록(`segments`)을 포함하는지 검증한다.
 *
 * @param value 파싱된 API 응답 값
 * @returns 유효한 경로 / 소요 시간 / 구간 정보 응답 여부
 */
function isDirectionsPathResponse(value: unknown): value is DirectionsPathResponse {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('path' in value) ||
    !('durationSeconds' in value) ||
    !('segments' in value)
  ) {
    return false;
  }
  const path = value.path;
  const durationSeconds = value.durationSeconds;
  const segments = value.segments;
  return (
    Array.isArray(path) &&
    path.length > 1 &&
    path.every(
      (point: unknown) =>
        typeof point === 'object' &&
        point !== null &&
        'latitude' in point &&
        'longitude' in point &&
        typeof point.latitude === 'number' &&
        Number.isFinite(point.latitude) &&
        typeof point.longitude === 'number' &&
        Number.isFinite(point.longitude),
    ) &&
    (durationSeconds === null ||
      (typeof durationSeconds === 'number' &&
        Number.isFinite(durationSeconds) &&
        durationSeconds >= 0)) &&
    Array.isArray(segments) &&
    segments.every(
      (segment: unknown) =>
        typeof segment === 'object' &&
        segment !== null &&
        'type' in segment &&
        'path' in segment &&
        'stops' in segment &&
        (segment.type === 'WALKING' || segment.type === 'BUS' || segment.type === 'SUBWAY') &&
        Array.isArray(segment.path) &&
        segment.path.every(
          (point: unknown) =>
            typeof point === 'object' &&
            point !== null &&
            'latitude' in point &&
            'longitude' in point &&
            typeof point.latitude === 'number' &&
            Number.isFinite(point.latitude) &&
            typeof point.longitude === 'number' &&
            Number.isFinite(point.longitude),
        ) &&
        Array.isArray(segment.stops) &&
        segment.stops.every((stop: unknown) => typeof stop === 'string'),
    )
  );
}

/**
 * 장소 지도 화면에서 장소 이름 / 주소와 상세 이동 / 길찾기 링크를 표시하는 내부 컴포넌트입니다.
 *
 * `routeState.destination` 좌표를 기준으로 길찾기 화면 이동 경로를 생성합니다.
 */
function PlacePanel({ place, routeState }: PlacePanelProps) {
  return (
    <div className="flex flex-col gap-24">
      <Link
        className="inline-flex w-fit items-center gap-8 text-body-b3 text-text-primary hover:underline"
        href={`/places/${encodeURIComponent(place.id)}`}
      >
        <Icon name="chevron-left" size={24} />
        <span>장소 상세 보기</span>
      </Link>
      <div className="flex flex-col gap-8">
        <h1 className="truncate text-heading-h3 text-text-primary">{place.name}</h1>
        <p className="flex items-center gap-4 text-body-b2 text-text-secondary">
          <Icon className="shrink-0" name="map" size={24} tone="muted" />
          <span className="truncate">{place.address}</span>
        </p>
      </div>
      <ButtonLink
        className="h-[60px] w-full bg-surface-cta hover:bg-state-cta-hover active:bg-state-cta-pressed"
        href={getPlaceMapHref(place.id, routeState.destination, 'directions')}
        icon="navigation"
      >
        길찾기
      </ButtonLink>
    </div>
  );
}

/**
 * 길찾기 화면에서 출발지 / 도착지, 출발지 지정 방법, 도보 / 대중교통 / 자동차별 예상 소요 시간이 표시되는 이동수단 선택 버튼을 렌더링하는 내부 컴포넌트입니다.
 *
 * 출발 입력창에 포커스하거나 주소 검색 버튼을 누르면 `OriginAddressSearch`로 전환해 출발지를 검색하며, 브라우저 뒤로 가기 / 앞으로 가기(`popstate`) 시 검색을 닫습니다.
 * 주소를 선택하면 URL에 반영하고 선택 / 취소 시 주소 검색 버튼으로 포커스를 되돌립니다.
 */
function DirectionsPanel({
  originSource,
  originStatus,
  onMapPick,
  onTransportChange,
  place,
  routeDurations,
  routeState,
}: DirectionsPanelProps) {
  const [searching, setSearching] = useState(false);
  const searchButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const close = () => setSearching(false);
    window.addEventListener('popstate', close);
    return () => window.removeEventListener('popstate', close);
  }, []);
  function closeSearch() {
    setSearching(false);
    searchButton.current?.focus();
  }
  return (
    <div className="flex flex-col gap-24">
      <Link
        className="inline-flex w-fit items-center gap-8 text-body-b3 font-medium text-text-secondary hover:underline"
        href={`/places/${encodeURIComponent(place.id)}`}
      >
        <Icon name="chevron-left" size={24} tone="inherit" />
        <span>장소 상세 보기</span>
      </Link>
      <div className="flex flex-col gap-8">
        {searching ? (
          <OriginAddressSearch
            placeId={place.id}
            onCancel={closeSearch}
            onSelect={(address) => {
              closeSearch();
              window.history.pushState(
                null,
                '',
                getSelectedOriginHref(place.id, routeState, address),
              );
            }}
          />
        ) : (
          <label className="flex min-w-0 flex-col gap-4 rounded-xl border border-border-default bg-surface-default px-16 py-12">
            <span className="text-caption-c2 font-medium text-text-tertiary">출발</span>
            <input
              aria-label="출발지 주소 검색"
              className="w-full min-w-0 bg-transparent text-body-b2 leading-[24px] font-medium text-text-primary outline-none placeholder:text-text-muted"
              onFocus={() => setSearching(true)}
              placeholder="출발지를 입력하세요"
              defaultValue={
                routeState.originLabel ??
                (originSource ? getOriginLabel(originSource, originStatus) : '')
              }
            />
          </label>
        )}
        <RouteLocation label="도착" value={place.name} />
      </div>
      <div aria-label="출발지 지정 방법" className="flex flex-wrap gap-8" role="group">
        <button
          aria-expanded={searching}
          className="inline-flex h-36 cursor-pointer items-center rounded-full border border-border-default bg-surface-default px-20 text-caption-c2 font-medium text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          onClick={() => setSearching(true)}
          ref={searchButton}
          type="button"
        >
          주소 검색
        </button>
        <button
          className="inline-flex h-36 cursor-pointer items-center rounded-full border border-border-default bg-surface-default px-20 text-caption-c2 font-medium text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          onClick={onMapPick}
          type="button"
        >
          지도에서 선택
        </button>
      </div>
      <div className="flex flex-col gap-16 pt-8">
        <p className="text-caption-c2 text-text-muted">이동수단</p>
        <div aria-label="이동수단" className="flex flex-wrap gap-8" role="group">
          <TransportChip
            durationSeconds={routeDurations.walking}
            onSelect={() => onTransportChange('walking')}
            selected={routeState.transport === 'walking'}
          >
            도보
          </TransportChip>
          <TransportChip
            durationSeconds={routeDurations.transit}
            onSelect={() => onTransportChange('transit')}
            selected={routeState.transport === 'transit'}
          >
            대중교통
          </TransportChip>
          <TransportChip
            durationSeconds={routeDurations.driving}
            onSelect={() => onTransportChange('driving')}
            selected={routeState.transport === 'driving'}
          >
            자동차
          </TransportChip>
        </div>
      </div>
    </div>
  );
}

/**
 * 지도에서 출발지를 선택할 때 안내 문구와 취소 / 확정 버튼을 표시하는 내부 컴포넌트입니다.
 */
function MapPickPanel({ onBack, onConfirm }: MapPickPanelProps) {
  return (
    <div className="flex flex-col gap-24">
      <button
        aria-label="지도에서 선택 취소"
        className="inline-flex size-24 items-center justify-center text-text-secondary outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        onClick={onBack}
        type="button"
      >
        <Icon name="chevron-left" size={24} tone="inherit" />
      </button>
      <p className="text-body-b2 text-text-secondary">지도를 움직여 출발 위치를 맞춰 주세요.</p>
      <Button className="w-full" onClick={onConfirm} variant="cta">
        이 위치를 출발지로
      </Button>
    </div>
  );
}

/**
 * 출발지 출처와 조회 상태에 따라 화면에 표시할 출발지 문구를 반환한다.
 *
 * 현재 위치나 선택한 위치가 있으면 해당 문구를 우선 반환하고, 조회 중이면 대기 문구, 사용할 수 없으면 미지정 문구를 반환한다.
 *
 * @param source 현재 적용된 출발지 출처
 * @param status 출발지 위치 조회 상태
 * @returns 화면에 표시할 출발지 안내 문구
 */
function getOriginLabel(source: OriginSource, status: OriginStatus) {
  if (source === 'current') return '현재 위치';
  if (source === 'selected') return '선택한 위치';
  if (status === 'loading') return '현재 위치 확인 중';
  return '출발지 미지정';
}

/**
 * 길찾기 패널에서 출발지 또는 도착지 박스 필드를 표시하는 내부 컴포넌트입니다.
 *
 * `label`이 `출발`일 때 상태 변경을 보조기기에 알리기 위해 `aria-live="polite"`를 적용하고, `도착`일 때 보조 배경(`bg-surface-subtle`)을 적용합니다.
 */
function RouteLocation({ label, value }: RouteLocationProps) {
  return (
    <div
      className={`flex min-w-0 flex-col gap-4 rounded-xl border border-border-default px-16 py-12 ${
        label === '도착' ? 'bg-surface-subtle' : 'bg-surface-default'
      }`}
    >
      <span className="text-caption-c2 font-medium text-text-secondary">{label}</span>
      <p
        aria-live={label === '출발' ? 'polite' : undefined}
        className="text-body-b2 leading-[24px] break-words text-text-primary"
      >
        {value}
      </p>
    </div>
  );
}

/**
 * 길찾기 패널에서 이동수단 선택 버튼을 표시하는 내부 컴포넌트입니다.
 *
 * `selected` 상태를 `aria-pressed`로 전달해 `true`이면 반전 배경 스타일을 적용하며, 소요 시간이 전달되면 이동수단 이름 뒤에 함께 표시합니다.
 */
function TransportChip({ children, durationSeconds, onSelect, selected }: TransportChipProps) {
  return (
    <button
      aria-pressed={selected}
      className={
        selected
          ? 'inline-flex h-36 cursor-pointer items-center rounded-full bg-surface-inverse px-20 text-caption-c2 font-medium text-text-inverse'
          : 'inline-flex h-36 cursor-pointer items-center rounded-full border border-border-default bg-surface-default px-20 text-caption-c2 font-medium text-text-primary'
      }
      onClick={onSelect}
      type="button"
    >
      {children}
      {durationSeconds !== undefined && durationSeconds !== null ? (
        <> {formatRouteDuration(durationSeconds)}</>
      ) : null}
    </button>
  );
}

/**
 * 초 단위 예상 소요 시간을 분 단위로 올림해 이동수단 버튼에 표시할 한국어 시간 문자열로 변환한다.
 *
 * 60분 미만이면 `N분`, 60분 이상이면 `H시간 M분` 또는 `H시간` 형식으로 반환한다.
 *
 * @param durationSeconds 초 단위 예상 소요 시간
 * @returns 포맷된 예상 소요 시간 문자열
 */
function formatRouteDuration(durationSeconds: number) {
  const minutes = Math.ceil(durationSeconds / 60);
  if (minutes < 60) return `${minutes}분`;

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes > 0 ? `${hours}시간 ${remainingMinutes}분` : `${hours}시간`;
}
