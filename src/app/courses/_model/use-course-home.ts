'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';

import { useLoginModalStore } from '@/app/_model/login-modal-store';
import { useSessionStore } from '@/app/_model/session-store';
import {
  isApiError,
  likeCourse,
  memberProfileQueryOptions,
  type RecommendedCoursesParams,
} from '@/shared/api';

import {
  courseHomeQueryKey,
  popularCoursesQueryOptions,
  recommendedCoursesQueryOptions,
  updateCachedCourseLike,
} from '../_api/course-home';
import type { CourseSummary } from './course';
import {
  type CourseHomeSort,
  type CourseViewer,
  getCourseHomeCourses,
  getCourseViewer,
} from './course-home';
import { getCourseRecommendationParams, hasCoursePreference } from './course-response';

export type CourseHomeViewerState =
  | {
      status: 'success';
      viewer: CourseViewer;
      /** 로그인한 회원 ID. 비회원이면 빈 문자열입니다. */
      memberId: string;
      recommendationParams: RecommendedCoursesParams;
    }
  | { status: 'pending' }
  | { status: 'error'; retry: () => void };

/**
 * 로그인 세션과 회원 프로필로 코스 홈의 사용자 상태와 추천 조건을 정합니다.
 *
 * 회원은 프로필의 선호 지역·콘셉트로 취향 설정 여부를 판단하므로 프로필을 받을 때까지 `pending`입니다.
 * @param viewerOverride Storybook처럼 사용자 상태를 직접 지정할 때 사용합니다. 프로필을 요청하지 않습니다.
 */
export function useCourseHomeViewer(viewerOverride?: CourseViewer): CourseHomeViewerState {
  const memberId = useSessionStore((state) => state.member?.memberId) ?? '';
  const profileQuery = useQuery({
    ...memberProfileQueryOptions(memberId),
    enabled: !viewerOverride && memberId.length > 0,
  });

  if (viewerOverride) {
    return { status: 'success', viewer: viewerOverride, memberId, recommendationParams: {} };
  }

  if (!memberId) {
    return { status: 'success', viewer: 'guest', memberId, recommendationParams: {} };
  }

  if (profileQuery.isError) {
    return { status: 'error', retry: () => void profileQuery.refetch() };
  }

  if (!profileQuery.data) return { status: 'pending' };

  return {
    status: 'success',
    viewer: getCourseViewer(true, hasCoursePreference(profileQuery.data)),
    memberId,
    recommendationParams: getCourseRecommendationParams(profileQuery.data),
  };
}

interface UseCourseHomeCoursesOptions {
  viewer: CourseViewer;
  sort: CourseHomeSort;
  memberId: string;
  recommendationParams: RecommendedCoursesParams;
}

/**
 * 사용자 상태와 정렬 기준에 맞는 코스 목록을 조회합니다.
 *
 * 추천 목록은 취향을 설정한 회원의 추천 정렬에서만 요청하고, 나머지는 인기 코스를 요청합니다.
 */
export function useCourseHomeCourses({
  viewer,
  sort,
  memberId,
  recommendationParams,
}: UseCourseHomeCoursesOptions) {
  const isRecommended = getCourseHomeCourses(viewer, sort, { recommended: true, popular: false });
  const recommendedQuery = useQuery({
    ...recommendedCoursesQueryOptions(memberId, recommendationParams),
    enabled: isRecommended,
  });
  const popularQuery = useQuery({
    ...popularCoursesQueryOptions(memberId),
    enabled: !isRecommended,
  });

  return getCourseHomeCourses(viewer, sort, {
    recommended: recommendedQuery,
    popular: popularQuery,
  });
}

/** 좋아요 요청이 실패했을 때 보여 줄 안내입니다. */
export type CourseLikeFailure = 'unauthorized' | 'failed';

/** 코스 좋아요 요청 함수입니다. Storybook에서 서버 응답을 흉내 낼 때 바꿔 넣습니다. */
export type CourseLikeRequest = (courseId: number) => Promise<void>;

interface UseCourseLikeOptions {
  viewer: CourseViewer;
  onFailure: (failure: CourseLikeFailure, anchor?: HTMLElement) => void;
  /** 좋아요 요청 함수 (기본값: 코스 좋아요 API) */
  request?: CourseLikeRequest;
}

/**
 * 코스 좋아요를 화면에 바로 반영하고 결과에 따라 맞춥니다.
 *
 * - 좋아요 상태는 목록 응답의 `liked`를 따르고, 누르면 캐시된 추천·인기 목록을 함께 바꿉니다.
 * - 비회원이 누르면 로그인 모달을 엽니다.
 * - 좋아요 취소 API가 없어서 이미 좋아요한 코스는 다시 요청하지 않습니다.
 * - 서버가 이미 좋아요한 코스라고 응답(409)하면 좋아요 상태는 두고 늘린 개수만 되돌립니다.
 * - 그 밖의 실패는 좋아요 상태와 개수를 모두 되돌립니다.
 */
export function useCourseLike({ viewer, onFailure, request = likeCourse }: UseCourseLikeOptions) {
  const queryClient = useQueryClient();
  const openLogin = useLoginModalStore((state) => state.openLogin);
  const pendingCourseIds = useRef(new Set<string>());

  async function like(course: CourseSummary, anchor?: HTMLElement) {
    if (viewer === 'guest') {
      openLogin();
      return;
    }

    const courseId = course.id;
    const numericCourseId = Number(courseId);
    if (course.liked || pendingCourseIds.current.has(courseId)) return;
    if (!Number.isSafeInteger(numericCourseId) || numericCourseId <= 0) {
      onFailure('failed', anchor);
      return;
    }

    pendingCourseIds.current.add(courseId);
    await queryClient.cancelQueries({ queryKey: courseHomeQueryKey });
    updateCachedCourseLike(queryClient, courseId, { liked: true, countDelta: 1 });

    try {
      await request(numericCourseId);
    } catch (error) {
      const alreadyLiked = isApiError(error, 409);
      updateCachedCourseLike(queryClient, courseId, { liked: alreadyLiked, countDelta: -1 });

      if (!alreadyLiked) {
        onFailure(isApiError(error, 401) ? 'unauthorized' : 'failed', anchor);
      }
    } finally {
      pendingCourseIds.current.delete(courseId);
    }
  }

  return { like };
}
