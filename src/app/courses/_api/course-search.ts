import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import type { RegionOption } from '@/features/region-filter';

import type { CourseSummary } from '../_model/course';
import {
  type CourseFilterState,
  type CourseSort,
  getCourseSuggestions,
  searchCourses,
} from '../_model/course-filters';
import { searchableCourses } from '../_model/courses.fixtures';

// 코스 검색 API가 생기기 전까지 임시 데이터에서 찾습니다. API 연동 때 queryFn만 바꿉니다.

interface CourseSearchParams {
  query: string;
  filters: CourseFilterState;
  sort: CourseSort;
  /** 시/군/구 선택에 세부 지역을 포함하기 위한 지역 목록입니다. */
  regions: readonly RegionOption[];
}

/** 조건에 맞는 코스 목록입니다. */
export function courseSearchQueryOptions({ query, filters, sort, regions }: CourseSearchParams) {
  return queryOptions({
    queryKey: ['courses', 'search', { query, filters, sort }],
    queryFn: async (): Promise<CourseSummary[]> =>
      searchCourses(searchableCourses, query, filters, sort, regions),
  });
}

/** 검색어 자동완성입니다. 입력 중에는 이전 결과를 유지합니다. */
export function courseSuggestionQueryOptions(query: string) {
  const normalizedQuery = query.trim();
  return queryOptions({
    queryKey: ['courses', 'suggestions', normalizedQuery],
    queryFn: async (): Promise<CourseSummary[]> =>
      getCourseSuggestions(searchableCourses, normalizedQuery),
    enabled: normalizedQuery.length > 0,
    placeholderData: keepPreviousData,
  });
}
