import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { type CourseListParams, getAllCourses, getCourses } from '@/shared/api';

import type { CourseSummary } from '../_model/course';
import { toCourseSummary } from '../_model/course-response';

/** 검색 결과 화면이 서버에서 한 번에 받는 코스 수입니다. 화면에는 8개씩 나눠 보여 줍니다. */
export const COURSE_SEARCH_API_PAGE_SIZE = 20;

/** 코스 검색 쿼리 키의 공통 앞부분입니다. */
export const courseSearchQueryKey = ['courses', 'search'] as const;

/**
 * 조건에 맞는 코스 목록을 페이지 단위로 불러옵니다 (검색어가 없을 때).
 *
 * 좋아요 여부(`liked`)가 회원마다 달라서 키에 회원 ID를 넣습니다.
 * @param memberId 로그인한 회원 ID. 비회원이면 빈 문자열입니다.
 * @param params 코스 목록 API 조건
 */
export function courseListInfiniteQueryOptions(memberId: string, params: CourseListParams) {
  const request = { ...params, size: COURSE_SEARCH_API_PAGE_SIZE };
  return infiniteQueryOptions({
    queryKey: [...courseSearchQueryKey, 'list', memberId, request],
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      const page = await getCourses({ ...request, page: pageParam }, { signal });
      return { ...page, content: page.content.map(toCourseSummary) };
    },
    getNextPageParam: (lastPage) =>
      lastPage.page + 1 < lastPage.totalPages ? lastPage.page + 1 : undefined,
  });
}

/**
 * 조건에 맞는 코스를 끝까지 불러옵니다. 코스 검색 API가 없어 검색어는 이 목록에서 거릅니다.
 * @param memberId 로그인한 회원 ID. 비회원이면 빈 문자열입니다.
 * @param params 코스 목록 API 조건
 */
export function allCoursesQueryOptions(memberId: string, params: CourseListParams) {
  return queryOptions({
    queryKey: [...courseSearchQueryKey, 'all', memberId, params],
    queryFn: async ({ signal }): Promise<CourseSummary[]> =>
      (await getAllCourses(params, { signal })).map(toCourseSummary),
  });
}

/**
 * 검색어 자동완성에 쓰는 인기순 전체 코스입니다. 입력할 때마다 다시 받지 않도록 5분 동안 재사용합니다.
 * @param memberId 로그인한 회원 ID. 비회원이면 빈 문자열입니다.
 */
export function courseSuggestionSourceQueryOptions(memberId: string) {
  return queryOptions({
    ...allCoursesQueryOptions(memberId, { sort: 'POPULAR' }),
    staleTime: 5 * 60 * 1000,
  });
}
