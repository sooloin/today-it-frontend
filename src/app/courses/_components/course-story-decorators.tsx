import type { Decorator } from '@storybook/nextjs-vite';
import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';

import { regionFixtures } from '@/features/region-filter';
import { type MemberProfile, memberProfileQueryOptions, regionQueryOptions } from '@/shared/api';

import { popularCoursesQueryOptions, recommendedCoursesQueryOptions } from '../_api/course-home';
import type { CourseSummary } from '../_model/course';
import { getCourseRecommendationParams } from '../_model/course-response';
import { popularCourses, recommendedCourses } from '../_model/courses.fixtures';

/** 스토리에서 흉내 낼 조회 상태입니다. 데이터를 넘기면 바로 성공 상태가 됩니다. */
export type StoryQueryState<T> = T | 'loading' | 'error';

/** `parameters.courseHome`으로 코스 홈 조회 결과를 정합니다. */
export interface CourseHomeStoryParameters {
  /** 추천 코스 (기본값: 임시 추천 코스) */
  recommended?: StoryQueryState<readonly CourseSummary[]>;
  /** 인기 코스 (기본값: 임시 인기 코스) */
  popular?: StoryQueryState<readonly CourseSummary[]>;
  /** 스토리에서 저장해 두는 로그인 회원 ID. 비우면 비회원이거나 사용자 상태를 직접 지정한 스토리입니다. */
  sessionMemberId?: string;
  /** 로그인 세션이 있을 때의 회원 프로필 (기본값: 조회 중) */
  profile?: StoryQueryState<MemberProfile>;
}

/**
 * 스토리용 QueryClient입니다. 지역 목록과 코스 홈 목록을 미리 넣어 두고,
 * `parameters.regions`와 `parameters.courseHome`으로 로딩·오류를 만듭니다.
 */
export const withCourseQueryClient: Decorator = (Story, context) => (
  <CourseStoryQueryClient
    courseHome={context.parameters.courseHome as CourseHomeStoryParameters | undefined}
    regionsState={context.parameters.regions as RegionsState}
  >
    <Story />
  </CourseStoryQueryClient>
);

type RegionsState = 'loading' | 'error' | undefined;

/**
 * 조회 하나의 결과를 미리 정합니다.
 *
 * 화면의 쿼리 옵션에 실제 API 함수가 들어 있어서 기본값으로는 바꿀 수 없으므로 캐시에 직접 넣습니다.
 * 데이터는 바로 성공 상태가 되고, 로딩은 끝나지 않는 요청을, 오류는 실패한 요청을 먼저 실행해 둡니다.
 */
function setStoryQuery<T>(queryClient: QueryClient, queryKey: QueryKey, state: StoryQueryState<T>) {
  if (state === 'loading' || state === 'error') {
    const query = queryClient.getQueryCache().build(queryClient, {
      queryKey,
      queryFn: () =>
        state === 'loading'
          ? new Promise<never>(() => {})
          : Promise.reject(new Error('스토리 조회 실패')),
      retry: false,
    });
    void query.fetch().catch(() => {});
    return;
  }

  queryClient.setQueryData(queryKey, state);
}

function CourseStoryQueryClient({
  regionsState,
  courseHome = {},
  children,
}: {
  regionsState: RegionsState;
  courseHome?: CourseHomeStoryParameters;
  children: ReactNode;
}) {
  const [client] = useState(() => {
    const queryClient = new QueryClient({
      // 미리 넣은 결과를 실제 API로 다시 요청하지 않도록 합니다.
      defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime: Infinity } },
    });
    setStoryQuery(queryClient, regionQueryOptions.queryKey, regionsState ?? regionFixtures);
    const { sessionMemberId = '', profile = 'loading' } = courseHome;
    const recommendationParams =
      typeof profile === 'object' ? getCourseRecommendationParams(profile) : {};

    setStoryQuery(
      queryClient,
      recommendedCoursesQueryOptions(sessionMemberId, recommendationParams).queryKey,
      courseHome.recommended ?? recommendedCourses,
    );
    setStoryQuery(
      queryClient,
      popularCoursesQueryOptions(sessionMemberId).queryKey,
      courseHome.popular ?? popularCourses,
    );
    if (sessionMemberId) {
      setStoryQuery(queryClient, memberProfileQueryOptions(sessionMemberId).queryKey, profile);
    }
    return queryClient;
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
