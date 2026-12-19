import { infiniteQueryOptions } from '@tanstack/react-query';

import { type CourseListParams, getCourses, MAX_COURSE_LIST_PAGE_SIZE } from '@/shared/api';

import { toCourseSummary } from '../_model/course-response';

/** 검색 결과 화면이 서버에서 한 번에 받는 코스 수입니다. 화면에는 8개씩 나눠 보여 줍니다. */
export const COURSE_SEARCH_API_PAGE_SIZE = 20;

/** 코스 검색 쿼리 키의 공통 앞부분입니다. */
export const courseSearchQueryKey = ['courses', 'search'] as const;

/**
 * 코스 목록을 페이지 단위로 받는 공통 옵션입니다.
 *
 * 좋아요 여부(`liked`)가 회원마다 달라서 키에 회원 ID를 넣습니다.
 */
function coursePagesInfiniteQueryOptions(
  kind: 'list' | 'all',
  memberId: string,
  params: CourseListParams,
  size: number,
) {
  const request = { ...params, size };
  return infiniteQueryOptions({
    queryKey: [...courseSearchQueryKey, kind, memberId, request],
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
 * 조건에 맞는 코스 목록을 [더 불러오기]로 한 페이지씩 불러옵니다 (검색어가 없을 때).
 * @param memberId 로그인한 회원 ID. 비회원이면 빈 문자열입니다.
 * @param params 코스 목록 API 조건
 */
export function courseListInfiniteQueryOptions(memberId: string, params: CourseListParams) {
  return coursePagesInfiniteQueryOptions('list', memberId, params, COURSE_SEARCH_API_PAGE_SIZE);
}

/**
 * 검색어로 거를 코스 목록을 최대 크기(100개) 페이지로 불러옵니다.
 *
 * 코스 검색 API가 없어 받은 목록에서 검색어로 거릅니다. 다음 페이지는 `useFetchRemainingPages`로
 * 필요한 만큼 이어 받고, 중간에 실패해도 앞서 받은 페이지는 남습니다.
 * @param memberId 로그인한 회원 ID. 비회원이면 빈 문자열입니다.
 * @param params 코스 목록 API 조건
 */
export function allCoursesInfiniteQueryOptions(memberId: string, params: CourseListParams) {
  return coursePagesInfiniteQueryOptions('all', memberId, params, MAX_COURSE_LIST_PAGE_SIZE);
}

/**
 * 검색어 자동완성에 쓰는 인기순 코스입니다. 입력할 때마다 다시 받지 않도록 5분 동안 재사용합니다.
 *
 * 받은 페이지에서 자동완성 개수를 채우면 다음 페이지는 받지 않습니다.
 * @param memberId 로그인한 회원 ID. 비회원이면 빈 문자열입니다.
 */
export function courseSuggestionSourceQueryOptions(memberId: string) {
  return infiniteQueryOptions({
    ...allCoursesInfiniteQueryOptions(memberId, { sort: 'POPULAR' }),
    staleTime: 5 * 60 * 1000,
  });
}
