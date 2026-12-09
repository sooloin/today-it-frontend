import { type QueryClient, queryOptions } from '@tanstack/react-query';

import {
  getPopularCourses,
  getRecommendedCourses,
  type RecommendedCoursesParams,
} from '@/shared/api';

import type { CourseSummary } from '../_model/course';
import { toCourseSummary } from '../_model/course-response';

/** 코스 홈 캐러셀에 보여 줄 인기 코스 수입니다. */
export const POPULAR_COURSE_COUNT = 10;

/** 코스 홈 목록 쿼리 키의 공통 앞부분입니다. 좋아요를 반영할 때 함께 갱신합니다. */
export const courseHomeQueryKey = ['courses', 'home'] as const;

/** 코스 홈의 인기 코스 목록입니다. 공개 데이터라 사용자와 관계없이 같은 키를 씁니다. */
export function popularCoursesQueryOptions() {
  return queryOptions({
    queryKey: [...courseHomeQueryKey, 'popular', { size: POPULAR_COURSE_COUNT }],
    queryFn: async ({ signal }): Promise<CourseSummary[]> => {
      const page = await getPopularCourses({ page: 0, size: POPULAR_COURSE_COUNT }, { signal });
      return page.content.map(toCourseSummary);
    },
  });
}

/**
 * 로그인한 회원의 추천 코스 목록입니다. 회원마다 결과가 다르므로 키에 회원 ID를 넣습니다.
 * @param memberId 로그인한 회원 ID
 * @param params 회원 취향으로 만든 추천 조건
 */
export function recommendedCoursesQueryOptions(memberId: string, params: RecommendedCoursesParams) {
  return queryOptions({
    queryKey: [...courseHomeQueryKey, 'recommended', memberId, params],
    queryFn: async ({ signal }): Promise<CourseSummary[]> => {
      const { courses } = await getRecommendedCourses(params, { signal });
      return courses.map(toCourseSummary);
    },
  });
}

/**
 * 코스 홈에 캐시된 모든 목록에서 같은 코스의 좋아요 수를 바꿉니다.
 * @param queryClient 쿼리 클라이언트
 * @param courseId 바꿀 코스 ID
 * @param delta 더하거나 뺄 좋아요 수
 */
export function updateCachedCourseLikeCount(
  queryClient: QueryClient,
  courseId: string,
  delta: number,
) {
  queryClient.setQueriesData<CourseSummary[]>({ queryKey: courseHomeQueryKey }, (courses) =>
    courses?.map((course) =>
      course.id === courseId
        ? { ...course, likeCount: Math.max(0, course.likeCount + delta) }
        : course,
    ),
  );
}
