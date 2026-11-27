'use client';

import { TopHeader } from '@/app/_components/top-header';

import type { CourseViewer } from '../_model/course-home';
import { useCourseViewer } from '../_model/use-course-viewer';
import { CourseSearchControls, type CourseSearchControlsProps } from './course-search-controls';

interface CoursesTopHeaderProps extends CourseSearchControlsProps {
  /** Storybook처럼 사용자 상태를 직접 지정할 때 사용합니다. 없으면 로그인 세션을 따릅니다. */
  viewer?: CourseViewer;
}

/**
 * 코스 탭의 상단 헤더입니다.
 *
 * 피그마 `Search/Search Area`(Type=Course)처럼 검색창 아래에 코스 필터 바를 두고,
 * 로그인 세션에 따라 로그인 버튼이나 프로필을 보여 줍니다. 검색·필터 조건은 결과 화면에서 넘겨받습니다.
 */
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
