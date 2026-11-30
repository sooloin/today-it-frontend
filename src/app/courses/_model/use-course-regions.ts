'use client';

import { useQuery } from '@tanstack/react-query';

import { toRegionOptions } from '@/features/region-filter';
import { regionQueryOptions } from '@/shared/api';

/** 코스 필터용 지역 목록입니다. 받기 전에는 `regions`가 `undefined`입니다. */
export function useCourseRegions() {
  const regionsQuery = useQuery(regionQueryOptions);
  const regions = regionsQuery.data ? toRegionOptions(regionsQuery.data) : undefined;
  return { regionsQuery, regions };
}
