'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { useSessionStore } from '@/app/_model/session-store';

import { allCoursesQueryOptions, courseListInfiniteQueryOptions } from '../_api/course-search';
import {
  type CourseFilterState,
  type CourseSort,
  filterCoursesByQuery,
  toCourseApiParams,
  validateCourseFilters,
} from './course-filters';
import { useCourseRegions } from './use-course-regions';

interface CoursesSearchOptions {
  query: string;
  /** URL에서 형식만 검사한 필터입니다. 지역 목록을 받은 뒤 다시 검증합니다. */
  initialFilters: CourseFilterState;
  sort: CourseSort;
}

/**
 * 코스 검색 결과를 불러옵니다.
 *
 * - 검색어가 없으면 목록 API를 페이지 단위로 불러오고 전체 개수는 `totalElements`를 씁니다.
 * - 검색어가 있으면 코스 검색 API가 없어서 조건에 맞는 목록을 끝까지 받은 뒤 제목·지역·콘셉트로 거릅니다.
 * - 지역 필터가 있으면 하위 구 코드를 알아야 해서 지역 목록을 받은 뒤 요청합니다.
 */
export function useCoursesSearch({ query, initialFilters, sort }: CoursesSearchOptions) {
  const memberId = useSessionStore((state) => state.member?.memberId) ?? '';
  const { regionsQuery, regions } = useCourseRegions();
  const needsRegions = initialFilters.regions.length > 0;
  const regionsReady = !needsRegions || regions !== undefined;
  const filters = validateCourseFilters(initialFilters, regions);
  const params = toCourseApiParams(filters, sort, regions ?? []);
  const hasQuery = Boolean(query.trim());

  const listQuery = useInfiniteQuery({
    ...courseListInfiniteQueryOptions(memberId, params),
    enabled: regionsReady && !hasQuery,
  });
  const allQuery = useQuery({
    ...allCoursesQueryOptions(memberId, params),
    enabled: regionsReady && hasQuery,
  });

  const pages = listQuery.data?.pages ?? [];
  const courses = hasQuery
    ? filterCoursesByQuery(allQuery.data ?? [], query)
    : Array.from(
        new Map(
          pages.flatMap((page) => page.content.map((course) => [course.id, course] as const)),
        ).values(),
      );
  const totalCount = hasQuery ? courses.length : (pages[0]?.totalElements ?? 0);

  const isRegionsError = needsRegions && !regions && regionsQuery.isError;
  /** 다음 페이지만 실패하면 받은 목록은 그대로 두고 [더 불러오기]로 다시 시도합니다. */
  const isCoursesError = hasQuery
    ? allQuery.isError
    : listQuery.isError && !listQuery.isFetchNextPageError;
  const isCoursesPending = hasQuery ? allQuery.isPending : listQuery.isPending;

  return {
    regions,
    filters,
    courses,
    totalCount,
    hasNextPage: !hasQuery && listQuery.hasNextPage,
    isFetchingNextPage: !hasQuery && listQuery.isFetchingNextPage,
    isLoading: !isRegionsError && (!regionsReady || isCoursesPending),
    isError: isRegionsError || isCoursesError,
    fetchNextPage: () => {
      if (!hasQuery && listQuery.hasNextPage && !listQuery.isFetchingNextPage) {
        void listQuery.fetchNextPage();
      }
    },
    retry: () => {
      if (isRegionsError) void regionsQuery.refetch();
      else if (hasQuery) void allQuery.refetch();
      else void listQuery.refetch();
    },
  };
}
