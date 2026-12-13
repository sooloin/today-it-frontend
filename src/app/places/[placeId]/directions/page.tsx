import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { getPlaceDetail, isApiError } from '@/shared/api';

import { PlaceMapView } from '../_components/place-map-view';
import { mapPlaceDetail } from '../_model/place-detail';
import { getPlaceMapRouteState } from '../_model/place-map';

export const metadata: Metadata = {
  title: '장소 길찾기 | ToDayIt',
  description: '장소를 도착지로 설정해 길찾기를 시작하세요.',
};

interface PlaceDirectionsPageProps {
  /** `placeId` 동적 세그먼트를 담은 Promise */
  params: Promise<{ placeId: string }>;
  /** 길찾기 화면의 URL 쿼리 파라미터 Promise */
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * 장소 길찾기 페이지를 서버에서 렌더링하는 PlaceDirectionsPage 컴포넌트입니다.
 *
 * `placeId` 형식 검증과 장소 상세 조회 결과에서 404 오류가 발생하면 `notFound()`를 호출하고, 정상 조회 시 쿼리 파라미터로 경로 상태를 계산해 `PlaceMapView`를 길찾기 모드로 렌더링합니다.
 */
export default async function PlaceDirectionsPage({
  params,
  searchParams,
}: PlaceDirectionsPageProps) {
  const [{ placeId }, query] = await Promise.all([params, searchParams]);
  if (!/^\d+$/.test(placeId) || !Number.isSafeInteger(Number(placeId))) notFound();

  const detail = await getPlaceDetail(Number(placeId)).catch((error: unknown) => {
    if (isApiError(error, 404)) notFound();
    throw error;
  });
  const place = mapPlaceDetail(detail);

  return (
    <PlaceMapView
      place={place}
      screen="directions"
      routeState={getPlaceMapRouteState(query, place.location)}
    />
  );
}
