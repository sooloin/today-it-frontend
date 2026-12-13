'use client';

import { useId, useState } from 'react';

import type { RecommendedCoursesParams } from '@/shared/api';
import { ToastProvider, useToast } from '@/shared/ui';

import type { CourseSummary } from '../_model/course';
import {
  canChangeCourseHomeSort,
  type CourseHomeSort,
  type CourseViewer,
  getCourseHomeNotice,
  getCourseHomeSortLabel,
  getDefaultCourseHomeSort,
} from '../_model/course-home';
import {
  type CourseLikeFailure,
  type CourseLikeRequest,
  useCourseHomeCourses,
  useCourseHomeViewer,
  useCourseLike,
} from '../_model/use-course-home';
import {
  CourseHomeEmptyContent,
  CourseHomeErrorContent,
  CourseHomeErrorState,
} from './course-home-error-state';
import { CourseHomeLayout } from './course-home-layout';
import { CourseHomeLoadingContent, CourseHomeLoadingView } from './course-home-loading-view';
import { CourseHomeNotice } from './course-home-notice';
import { CourseHomeSortSelect } from './course-home-sort-select';
import { CourseStackCarousel } from './course-stack-carousel';
import { CoursesTopHeader } from './courses-top-header';

interface CoursesHomeViewProps {
  /** Storybook처럼 사용자 상태를 직접 지정할 때 사용합니다. 없으면 로그인 세션과 회원 프로필을 따릅니다. */
  viewer?: CourseViewer;
  /** Storybook에서 좋아요 응답을 흉내 낼 때 사용합니다. 없으면 코스 좋아요 API를 호출합니다. */
  likeRequest?: CourseLikeRequest;
}

/**
 * 코스 탭의 홈 화면입니다. Footer는 루트 레이아웃에서 표시합니다.
 *
 * 로그인 세션과 회원 취향을 따라 헤더와 섹션이 바뀝니다. 로그인하거나 로그아웃하면
 * 정렬을 새 사용자 상태의 처음 값으로 되돌리고, 목록과 좋아요 여부는 그 회원 기준으로 다시 불러옵니다.
 */
export function CoursesHomeView({ viewer: viewerOverride, likeRequest }: CoursesHomeViewProps) {
  const viewerState = useCourseHomeViewer(viewerOverride);

  if (viewerState.status === 'pending') {
    return <CourseHomeLoadingView viewer={viewerOverride} />;
  }

  return (
    <ToastProvider>
      <CoursesTopHeader viewer={viewerOverride} />
      {viewerState.status === 'error' ? (
        <CourseHomeErrorState onRetry={viewerState.retry} />
      ) : (
        <CourseHomeSection
          key={viewerState.viewer}
          likeRequest={likeRequest}
          memberId={viewerState.memberId}
          recommendationParams={viewerState.recommendationParams}
          viewer={viewerState.viewer}
        />
      )}
    </ToastProvider>
  );
}

interface CourseHomeSectionProps {
  viewer: CourseViewer;
  likeRequest?: CourseLikeRequest;
  memberId: string;
  recommendationParams: RecommendedCoursesParams;
}

/** 서버가 알려 준 좋아요 여부로 좋아요한 코스 ID를 모읍니다. */
function getLikedCourseIds(courses: readonly CourseSummary[]) {
  return new Set(courses.filter((course) => course.liked).map((course) => course.id));
}

const likeFailureMessages: Record<CourseLikeFailure, string> = {
  unauthorized: '로그인 후 이용할 수 있어요.',
  failed: '좋아요 처리에 실패했어요. 다시 시도해 주세요.',
};

/**
 * 회원은 추천·인기 코스를 바꿔 볼 수 있고, 비회원은 로그인 안내와 인기 코스를 봅니다.
 * 비회원이 좋아요를 누르면 로그인 모달을 엽니다.
 */
function CourseHomeSection({
  viewer,
  likeRequest,
  memberId,
  recommendationParams,
}: CourseHomeSectionProps) {
  const toast = useToast();
  const [sort, setSort] = useState<CourseHomeSort>(() => getDefaultCourseHomeSort(viewer));
  const titleId = useId();
  const notice = getCourseHomeNotice(viewer);
  const title = getCourseHomeSortLabel(sort);
  const coursesQuery = useCourseHomeCourses({ viewer, sort, memberId, recommendationParams });
  const { like } = useCourseLike({
    viewer,
    request: likeRequest,
    onFailure: (failure, anchor) => {
      toast.add({
        id: 'course-home-like-notice',
        title: likeFailureMessages[failure],
        positionerProps: {
          anchor,
          side: 'bottom',
          align: 'end',
          sideOffset: 12,
          positionMethod: 'fixed',
          collisionPadding: 20,
          collisionAvoidance: { side: 'none', align: 'shift' },
        },
      });
    },
  });

  function renderCourses() {
    if (coursesQuery.isPending) return <CourseHomeLoadingContent />;
    if (coursesQuery.isError) {
      return <CourseHomeErrorContent onRetry={() => void coursesQuery.refetch()} />;
    }
    if (coursesQuery.data.length === 0) return <CourseHomeEmptyContent />;

    return (
      <CourseStackCarousel
        courses={coursesQuery.data}
        key={sort}
        label={title}
        likedCourseIds={getLikedCourseIds(coursesQuery.data)}
        onLikeClick={(course, button) => void like(course, button)}
      />
    );
  }

  return (
    <CourseHomeLayout busy={coursesQuery.isPending} titleId={titleId}>
      {notice ? <CourseHomeNotice notice={notice} /> : null}
      {canChangeCourseHomeSort(viewer) ? (
        <CourseHomeSortSelect id={titleId} onValueChange={setSort} value={sort} />
      ) : (
        <h2 className="text-heading-h2 text-text-primary" id={titleId}>
          {title}
        </h2>
      )}
      {renderCourses()}
    </CourseHomeLayout>
  );
}
