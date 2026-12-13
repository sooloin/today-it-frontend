'use client';

import type { KakaoMapPosition } from '@/shared/lib';
import { cn } from '@/shared/lib';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';

import {
  type KakaoMapPlaceMarker,
  type KakaoMapRouteSegment,
  type KakaoMapStatus,
  useKakaoMap,
} from './use-kakao-map';

export type { KakaoMapPlaceMarker, KakaoMapRouteSegment } from './use-kakao-map';

export interface KakaoMapProps {
  /** 지도 중심 좌표 */
  center: KakaoMapPosition;
  /** 지도에 표시할 장소 마커 목록 (기본값: 빈 배열) */
  markers?: KakaoMapPlaceMarker[];
  /** 지도에 표시할 경로 좌표 목록 (2개 이상일 때 경로선 표시) */
  routePath?: KakaoMapPosition[];
  /** 지도에 구간별 색상으로 표시할 경로 목록 (`routePath`와 함께 좌표가 2개 이상인 구간이 있을 때 우선 표시) */
  routeSegments?: KakaoMapRouteSegment[];
  /** 카카오 지도 확대 레벨 (기본값: `4`) */
  level?: number;
  /** 지도 섹션에 추가로 적용할 CSS 클래스명 */
  className?: string;
  /** 지도 섹션의 접근성 이름 (기본값: `'장소 지도'`) */
  label?: string;
  /** 지도 확대 / 축소 컨트롤 표시 여부 (기본값: `false`) */
  showZoomControls?: boolean;
  /** 데스크톱에서 지도 중심을 픽셀 단위로 이동할 오프셋 */
  panOffset?: { x: number; y: number };
  /** 사용자가 지도를 드래그한 뒤 변경된 중심 좌표를 전달하는 콜백 */
  onCenterChange?: (center: KakaoMapPosition) => void;
}

export interface KakaoMapStatusProps {
  /** 현재 지도 로딩 상태 */
  status: KakaoMapStatus;
  /** 오류 상태에서 다시 시도 버튼 클릭 시 호출되는 콜백 */
  onRetry?: () => void;
}

const defaultMarkers: KakaoMapPlaceMarker[] = [];

/**
 * 지정한 중심 좌표와 마커 / 경로를 카카오 지도에 렌더링하는 공용 KakaoMap 컴포넌트입니다.
 *
 * 내부적으로 `useKakaoMap` 훅을 사용해 SDK 로드와 지도 상태 동기화를 처리합니다.
 * 지도가 준비되기 전에는 지도 컨테이너를 숨기고 `KakaoMapStatus`로 로딩 / 앱 키 미설정 / 오류 상태를 표시합니다.
 *
 * @example
 * ```tsx
 * <KakaoMap center={{ latitude: 37.5665, longitude: 126.978 }} markers={markers} />
 * ```
 */
export function KakaoMap({
  center,
  markers = defaultMarkers,
  routePath,
  routeSegments,
  level = 4,
  className,
  label = '장소 지도',
  showZoomControls = false,
  panOffset,
  onCenterChange,
}: KakaoMapProps) {
  const { containerRef, status, retry, zoomIn, zoomOut, canZoomIn, canZoomOut } = useKakaoMap({
    center,
    level,
    markers,
    routePath,
    routeSegments,
    panOffset,
    onCenterChange,
  });

  const isReady = status === 'ready';

  return (
    <section
      aria-label={label}
      className={cn(
        'relative min-h-[320px] overflow-hidden rounded-lg bg-surface-subtle',
        className,
      )}
      data-slot="kakao-map"
    >
      <div
        aria-hidden={!isReady}
        className={cn('absolute inset-0', !isReady && 'invisible')}
        ref={containerRef}
      />
      {isReady ? (
        showZoomControls ? (
          <div
            aria-label="지도 확대 및 축소"
            className="absolute top-16 right-16 z-10 flex h-[97px] w-[48px] flex-col overflow-hidden rounded-xl bg-surface-default shadow-[0_8px_24px_rgba(0,0,0,0.16)] max-sm:top-auto max-sm:bottom-16 sm:right-[56px]"
            role="group"
          >
            <button
              aria-label="지도 확대"
              className={`flex w-full flex-1 items-center justify-center transition-colors hover:bg-surface-subtle active:bg-surface-placeholder disabled:cursor-not-allowed disabled:hover:bg-surface-default ${canZoomIn ? 'text-icon-default' : 'text-icon-disabled'}`}
              disabled={!canZoomIn}
              onClick={zoomIn}
              type="button"
            >
              <Icon name="add" size={24} />
            </button>
            <div aria-hidden="true" className="h-[1px] w-full shrink-0 bg-border-default" />
            <button
              aria-label="지도 축소"
              className={`flex w-full flex-1 items-center justify-center transition-colors hover:bg-surface-subtle active:bg-surface-placeholder disabled:cursor-not-allowed disabled:hover:bg-surface-default ${canZoomOut ? 'text-icon-default' : 'text-icon-disabled'}`}
              disabled={!canZoomOut}
              onClick={zoomOut}
              type="button"
            >
              <svg
                aria-hidden="true"
                fill="none"
                height="24"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                viewBox="0 0 24 24"
                width="24"
              >
                <path d="M5 12h14" />
              </svg>
            </button>
          </div>
        ) : null
      ) : (
        <KakaoMapStatus status={status} onRetry={retry} />
      )}
    </section>
  );
}

/**
 * 카카오 지도의 로딩 / 앱 키 미설정 / 오류 상태를 오버레이로 표시하는 공용 KakaoMapStatus 컴포넌트입니다.
 *
 * `status`가 `'ready'`이면 아무것도 렌더링하지 않습니다.
 * `'error'` 상태에서 `onRetry`가 전달되면 다시 시도 버튼을 표시해 콜백을 호출합니다.
 */
export function KakaoMapStatus({ status, onRetry }: KakaoMapStatusProps) {
  if (status === 'ready') return null;

  if (status === 'loading') {
    return (
      <div
        aria-live="polite"
        className="absolute inset-0 flex items-center justify-center text-body-b2 text-text-secondary"
        role="status"
      >
        지도를 불러오는 중이에요.
      </div>
    );
  }

  const isMissingKey = status === 'missing-key';

  return (
    <div
      aria-live="polite"
      className="absolute inset-0 flex flex-col items-center justify-center gap-12 px-20 text-center"
      role="alert"
    >
      <div className="flex flex-col gap-4">
        <p className="text-body-b1 text-text-primary">지도를 표시할 수 없어요.</p>
        <p className="text-body-b3 text-text-secondary">
          {isMissingKey
            ? '지도 서비스 설정이 완료되면 장소 위치를 확인할 수 있어요.'
            : '잠시 후 다시 시도해 주세요.'}
        </p>
      </div>
      {!isMissingKey && onRetry ? (
        <Button onClick={onRetry} size="sm">
          다시 시도
        </Button>
      ) : null}
    </div>
  );
}
