'use client';

import { useQuery } from '@tanstack/react-query';

import { toRegionOptions } from '@/features/region-filter';
import { regionQueryOptions } from '@/shared/api';

/**
 * 코스 필터에 쓸 지역 목록을 지역 API에서 받습니다. 장소와 같은 쿼리 키라 캐시를 함께 씁니다.
 * @returns 받기 전이면 `regions`가 `undefined`입니다.
 */
export function useCourseRegions() {
  const regionsQuery = useQuery(regionQueryOptions);
  const regions = regionsQuery.data ? toRegionOptions(regionsQuery.data) : undefined;
  return { regionsQuery, regions };
}
