'use client';

import { TopHeader } from '@/app/_components/top-header';

import type { CourseViewer } from '../_model/course-home';
import { useCourseViewer } from '../_model/use-course-viewer';
import { CourseSearchControls, type CourseSearchControlsProps } from './course-search-controls';

interface CoursesTopHeaderProps extends CourseSearchControlsProps {
  /** Storybook처럼 사용자 상태를 직접 지정할 때 사용합니다. 없으면 로그인 세션을 따릅니다. */
  viewer?: CourseViewer;
}

/** 코스 탭 상단 헤더입니다 (검색창 + 필터 바). */
export function CoursesTopHeader({
  viewer: viewerOverride,
  ...searchProps
}: CoursesTopHeaderProps) {
  const { viewer, nickname } = useCourseViewer(viewerOverride);

  return (
    <TopHeader
      activeSection="courses"
      auth={viewer === 'guest' ? 'guest' : 'member'}
      hasFilters
      nickname={nickname}
      searchContent={<CourseSearchControls {...searchProps} />}
    />
  );
}
