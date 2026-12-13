import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';

import {
  type KakaoMapCustomOverlay,
  type KakaoMapInstance,
  type KakaoMapMarker,
  type KakaoMapPolyline,
  type KakaoMapPosition,
  type KakaoMapsApi,
  loadKakaoMapsSdk,
} from '@/shared/lib';

export type KakaoMapStatus = 'loading' | 'ready' | 'missing-key' | 'error';

export interface KakaoMapPlaceMarker extends KakaoMapPosition {
  id: string | number;
  title: string;
  /** 마커 표시 형태 (`'pin'` 기본 핀, `'pill'` 장소명 라벨, `'origin'` 출발지, `'destination'` 도착지) */
  variant?: 'pin' | 'pill' | 'origin' | 'destination';
}

export interface KakaoMapRouteSegment {
  /** 구간 경로 좌표 목록 (2개 이상일 때 경로선 표시) */
  path: KakaoMapPosition[];
  /** 구간 경로선 색상 */
  strokeColor: string;
}

interface UseKakaoMapOptions {
  center: KakaoMapPosition;
  level: number;
  markers: KakaoMapPlaceMarker[];
  routePath?: KakaoMapPosition[];
  routeSegments?: KakaoMapRouteSegment[];
  panOffset?: { x: number; y: number };
  onCenterChange?: (center: KakaoMapPosition) => void;
}

interface UseKakaoMapResult {
  containerRef: RefObject<HTMLDivElement | null>;
  status: KakaoMapStatus;
  retry: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  canZoomIn: boolean;
  canZoomOut: boolean;
}

/**
 * 장소명과 원형 아이콘을 포함한 파란색 pill 형태의 커스텀 오버레이 DOM 요소를 생성한다.
 *
 * @param title 오버레이에 표시할 장소 이름
 * @returns 카카오 지도 `CustomOverlay`에 전달할 DOM 요소
 */
function createPlacePillOverlayContent(title: string): HTMLElement {
  const primaryColor = 'var(--td-color-primary-600, #2386b8)';

  const wrapper = document.createElement('div');
  Object.assign(wrapper.style, {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    pointerEvents: 'auto',
    filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.18))',
  });

  const pill = document.createElement('div');
  Object.assign(pill.style, {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    height: '40px',
    padding: '6px 14px 6px 6px',
    borderRadius: '9999px',
    backgroundColor: primaryColor,
    color: '#ffffff',
    fontSize: '14px',
    fontWeight: '600',
    lineHeight: '1',
    whiteSpace: 'nowrap',
  });

  const iconCircle = document.createElement('span');
  Object.assign(iconCircle.style, {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '28px',
    height: '28px',
    borderRadius: '9999px',
    backgroundColor: '#ffffff',
    color: primaryColor,
    flexShrink: '0',
  });
  iconCircle.innerHTML =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/></svg>';

  const label = document.createElement('span');
  label.textContent = title;

  const pointer = document.createElement('div');
  Object.assign(pointer.style, {
    width: '0',
    height: '0',
    borderLeft: '7px solid transparent',
    borderRight: '7px solid transparent',
    borderTop: `8px solid ${primaryColor}`,
    marginTop: '-1px',
  });

  pill.append(iconCircle, label);
  wrapper.append(pill, pointer);
  return wrapper;
}

/**
 * 길찾기 출발지 / 도착지 라벨과 SVG 마커를 포함한 커스텀 오버레이 DOM 요소를 생성한다.
 *
 * @param variant 경로 마커 구분 (`'origin'` 또는 `'destination'`)
 * @param title 오버레이 라벨에 표시할 위치 이름
 * @returns 카카오 지도 `CustomOverlay`에 전달할 DOM 요소
 */
function createRouteMarkerOverlayContent(
  variant: 'origin' | 'destination',
  title: string,
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'flex flex-col items-center gap-4';
  wrapper.style.width = 'max-content';

  const label = document.createElement('div');
  label.className =
    'flex max-w-[228px] items-center gap-8 overflow-hidden rounded-full bg-surface-default px-14 py-8 text-caption-c2 leading-normal shadow-[0_8px_24px_rgba(0,0,0,0.16)]';

  const role = document.createElement('span');
  role.className =
    variant === 'destination' ? 'shrink-0 text-text-brand' : 'shrink-0 text-text-muted';
  role.textContent = variant === 'destination' ? '도착' : '출발';

  const name = document.createElement('span');
  name.className =
    'max-w-[200px] overflow-hidden text-ellipsis whitespace-nowrap font-medium text-text-primary';
  name.textContent = title;
  label.append(role, name);
  wrapper.append(label);

  const marker = document.createElement('div');
  if (variant === 'destination') {
    marker.className = 'h-[48px] w-[40px] shrink-0';
    const pin = document.createElement('img');
    pin.alt = '';
    pin.height = 48;
    pin.src = '/images/map/destination-pin.svg';
    pin.width = 40;
    marker.append(pin);
  } else {
    marker.className = 'relative h-[24px] w-[24px] shrink-0';
    const dot = document.createElement('img');
    dot.alt = '';
    dot.height = 72;
    dot.src = '/images/map/origin-dot.svg';
    dot.style.display = 'block';
    dot.style.maxWidth = 'none';
    dot.style.maxHeight = 'none';
    dot.style.position = 'absolute';
    dot.style.left = '-24px';
    dot.style.top = '-16px';
    dot.width = 72;
    marker.append(dot);
  }
  wrapper.append(marker);
  return wrapper;
}

/**
 * 카카오 지도 SDK 로드와 지도 인스턴스 / 마커 / 경로선 / 확대 레벨 동기화 상태를 관리하는 훅이다.
 *
 * `NEXT_PUBLIC_KAKAO_MAPS_APP_KEY`가 없으면 `'missing-key'` 상태를 유지한다.
 * 지도가 준비되면 `center` / `level` / `markers` / `routePath` / `routeSegments` 변경에 맞춰 중심 좌표 / 확대 레벨 / 마커 / 경로선을 갱신하고 `zoom_changed` / `dragend` 이벤트를 구독한다.
 * `routePath`와 함께 좌표가 2개 이상인 `routeSegments`가 전달되면 구간별 색상으로 경로선을 그리며, 그렇지 않고 `routePath`가 2개 이상이면 기본 색상으로 단일 경로선을 그린다.
 * 2개 이상의 `routePath`가 새로 전달되면 경로와 마커가 보이도록 지도 범위를 한 번 맞춘다.
 * 언마운트 또는 재시도 시 이벤트 리스너 / 마커 / 경로선 / 컨테이너 DOM을 정리한다.
 *
 * @param options 지도 초기화 및 동기화 옵션 객체
 * @param options.center 지도 중심 좌표
 * @param options.level 카카오 지도 확대 레벨
 * @param options.markers 지도에 표시할 장소 마커 목록
 * @param options.routePath 지도에 표시할 경로 좌표 목록 (2개 이상일 때 경로선 표시)
 * @param options.routeSegments 지도에 구간별 색상으로 표시할 경로 목록 (`routePath`와 함께 좌표가 2개 이상인 구간이 있을 때 우선 표시)
 * @param options.panOffset 데스크톱에서 지도 중심을 픽셀 단위로 이동할 오프셋
 * @param options.onCenterChange 사용자가 지도를 드래그한 뒤 변경된 중심 좌표를 전달하는 콜백
 * @returns 지도 컨테이너 ref / 현재 로딩 상태 / 재시도 / 확대 및 축소 제어 함수와 가능 여부를 포함한 객체
 */
export function useKakaoMap({
  center,
  level,
  markers,
  routePath,
  routeSegments,
  panOffset,
  onCenterChange,
}: UseKakaoMapOptions): UseKakaoMapResult {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<KakaoMapInstance | null>(null);
  const mapsRef = useRef<KakaoMapsApi | null>(null);
  const mapMarkersRef = useRef<Array<KakaoMapMarker | KakaoMapCustomOverlay>>([]);
  const mapPolylinesRef = useRef<KakaoMapPolyline[]>([]);
  const fittedRouteRef = useRef<{ map: KakaoMapInstance; key: string } | null>(null);
  const configRef = useRef({ center, level, markers, routePath, routeSegments });
  const levelRef = useRef(level);
  const onCenterChangeRef = useRef(onCenterChange);
  const [attempt, setAttempt] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(level);
  const [status, setStatus] = useState<KakaoMapStatus>(
    process.env.NEXT_PUBLIC_KAKAO_MAPS_APP_KEY ? 'loading' : 'missing-key',
  );

  useEffect(() => {
    configRef.current = { center, level, markers, routePath, routeSegments };
  }, [center, level, markers, routePath, routeSegments]);

  useEffect(() => {
    onCenterChangeRef.current = onCenterChange;
  }, [onCenterChange]);

  useEffect(() => {
    let isActive = true;
    const appKey = process.env.NEXT_PUBLIC_KAKAO_MAPS_APP_KEY;
    const container = containerRef.current;
    let cleanupZoomListener: (() => void) | undefined;

    if (!appKey || !container) return;

    loadKakaoMapsSdk(appKey)
      .then((maps) => {
        if (!isActive) return;

        mapsRef.current = maps;
        const map = new maps.Map(container, {
          center: new maps.LatLng(
            configRef.current.center.latitude,
            configRef.current.center.longitude,
          ),
          level: configRef.current.level,
        });
        mapRef.current = map;
        setZoomLevel(map.getLevel());
        const syncZoomLevel = () => setZoomLevel(map.getLevel());
        maps.event?.addListener(map, 'zoom_changed', syncZoomLevel);
        const syncCenter = () => {
          const mapCenter = map.getCenter?.();
          const latitude = mapCenter?.getLat?.() ?? mapCenter?.latitude;
          const longitude = mapCenter?.getLng?.() ?? mapCenter?.longitude;
          if (latitude === undefined || longitude === undefined) return;
          onCenterChangeRef.current?.({ latitude, longitude });
        };
        maps.event?.addListener(map, 'dragend', syncCenter);
        cleanupZoomListener = () => {
          maps.event?.removeListener?.(map, 'zoom_changed', syncZoomLevel);
          maps.event?.removeListener?.(map, 'dragend', syncCenter);
        };
        setStatus('ready');
      })
      .catch(() => {
        if (isActive) setStatus('error');
      });

    return () => {
      isActive = false;
      cleanupZoomListener?.();
      mapMarkersRef.current.forEach((marker) => marker.setMap(null));
      mapMarkersRef.current = [];
      mapPolylinesRef.current.forEach((polyline) => polyline.setMap(null));
      mapPolylinesRef.current = [];
      mapRef.current = null;
      mapsRef.current = null;
      container.replaceChildren();
    };
  }, [attempt]);

  const offsetX = panOffset?.x ?? 0;
  const offsetY = panOffset?.y ?? 0;

  // 마커와 경로를 다시 그릴 때 사용자가 이동한 지도 중심을 덮어쓰지 않는다.
  useEffect(() => {
    const map = mapRef.current;
    const maps = mapsRef.current;
    if (status !== 'ready' || !map || !maps) return;

    map.setCenter(new maps.LatLng(center.latitude, center.longitude));
    if ((offsetX !== 0 || offsetY !== 0) && window.innerWidth >= 640) {
      map.panBy?.(offsetX, offsetY);
    }
  }, [center.latitude, center.longitude, offsetX, offsetY, status]);

  useEffect(() => {
    const map = mapRef.current;
    if (status !== 'ready' || !map || levelRef.current === level) return;
    map.setLevel(level);
    setZoomLevel(level);
    levelRef.current = level;
  }, [level, status]);

  useEffect(() => {
    const map = mapRef.current;
    const maps = mapsRef.current;
    if (status !== 'ready' || !map || !maps) return;

    mapMarkersRef.current.forEach((marker) => marker.setMap(null));
    mapMarkersRef.current = markers.map((marker) => {
      const position = new maps.LatLng(marker.latitude, marker.longitude);
      if (
        (marker.variant === 'pill' ||
          marker.variant === 'origin' ||
          marker.variant === 'destination') &&
        maps.CustomOverlay
      ) {
        return new maps.CustomOverlay({
          map,
          position,
          content:
            marker.variant === 'pill'
              ? createPlacePillOverlayContent(marker.title)
              : createRouteMarkerOverlayContent(marker.variant, marker.title),
          yAnchor: marker.variant === 'origin' ? 0.8 : 1,
        });
      }

      return new maps.Marker({
        map,
        position,
        title: marker.title,
      });
    });

    mapPolylinesRef.current = [];
    const drawableSegments = (routeSegments ?? [])
      .filter((segment) => segment.path.length > 1)
      .map(({ path, strokeColor }) => ({
        path: path.map(({ latitude, longitude }) => new maps.LatLng(latitude, longitude)),
        strokeColor,
      }));
    const routeToDraw =
      drawableSegments.length > 0 && routePath
        ? drawableSegments
        : routePath && routePath.length > 1
          ? [
              {
                path: routePath.map(
                  ({ latitude, longitude }) => new maps.LatLng(latitude, longitude),
                ),
                strokeColor: '#2386b8',
              },
            ]
          : [];

    const Polyline = maps.Polyline;
    if (routeToDraw.length > 0 && Polyline) {
      // 각 경로 구간에 흰색 외곽선과 지정된 색의 점선을 겹쳐 지도 배경과 구분한다.
      routeToDraw.forEach(({ path, strokeColor }) => {
        mapPolylinesRef.current.push(
          new Polyline({
            map,
            path,
            strokeWeight: 10,
            strokeColor: '#ffffff',
            strokeOpacity: 1,
            strokeStyle: 'solid',
            zIndex: 1,
          }),
          new Polyline({
            map,
            path,
            strokeWeight: 6,
            strokeColor,
            strokeOpacity: 1,
            strokeStyle: 'dashed',
            zIndex: 2,
          }),
        );
      });
    }

    if (routePath && routePath.length > 1) {
      const path = routePath.map(({ latitude, longitude }) => new maps.LatLng(latitude, longitude));
      const routeKey = routePath
        .map(({ latitude, longitude }) => `${latitude},${longitude}`)
        .join(';');
      // 같은 경로에서 마커나 상태만 갱신될 때 사용자 줌 / 이동을 덮어쓰지 않도록 경로당 한 번만 범위를 맞춘다.
      if (
        map.setBounds &&
        maps.LatLngBounds &&
        (fittedRouteRef.current?.map !== map || fittedRouteRef.current.key !== routeKey)
      ) {
        const bounds = new maps.LatLngBounds();
        path.forEach((position) => bounds.extend(position));
        markers.forEach(({ latitude, longitude }) => {
          bounds.extend(new maps.LatLng(latitude, longitude));
        });
        const isMobile = window.innerWidth < 640;
        // 상단(모바일) 또는 좌측(데스크톱) 정보 패널에 경로가 가리지 않도록 패딩을 적용한다.
        map.setBounds(bounds, isMobile ? 460 : 48, isMobile ? 80 : 56, 24, isMobile ? 80 : 520);
        setZoomLevel(map.getLevel());
        fittedRouteRef.current = { map, key: routeKey };
      }
    } else {
      fittedRouteRef.current = null;
    }

    return () => {
      mapMarkersRef.current.forEach((marker) => marker.setMap(null));
      mapMarkersRef.current = [];
      mapPolylinesRef.current.forEach((polyline) => polyline.setMap(null));
      mapPolylinesRef.current = [];
    };
  }, [markers, routePath, routeSegments, status]);

  const retry = useCallback(() => {
    setStatus('loading');
    setAttempt((current) => current + 1);
  }, []);

  const zoomIn = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const nextLevel = Math.max(1, map.getLevel() - 1);
    map.setLevel(nextLevel, { animate: true });
    setZoomLevel(nextLevel);
  }, []);

  const zoomOut = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const nextLevel = Math.min(14, map.getLevel() + 1);
    map.setLevel(nextLevel, { animate: true });
    setZoomLevel(nextLevel);
  }, []);

  return {
    containerRef,
    status,
    retry,
    zoomIn,
    zoomOut,
    canZoomIn: zoomLevel > 1,
    canZoomOut: zoomLevel < 14,
  };
}
