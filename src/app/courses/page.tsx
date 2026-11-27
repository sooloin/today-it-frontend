import type { Metadata } from 'next';

import { CoursesHomeView } from './_components/courses-home-view';
import { CoursesSearchView } from './_components/courses-search-view';
import {
  getCourseFilterCount,
  normalizeCourseFilters,
  normalizeCourseQuery,
  normalizeCourseSort,
} from './_model/course-filters';
import { popularCourses, recommendedCourses } from './_model/courses.fixtures';

export const metadata: Metadata = {
  title: '코스 | ToDayIt',
  description: '취향에 맞는 코스와 지금 인기있는 코스를 둘러보세요.',
};

/**
 * 코스 탭입니다.
 *
 * 검색어(`q`)나 필터(`region`·`district`·`concept`·`duration`)가 있으면 검색 결과를, 없으면 코스 홈을 보여 줍니다.
 * 코스 홈은 로그인 세션에 따라 비회원·회원 화면을 보여 줍니다.
 * 취향 미설정 화면은 취향 정보 연동 전까지 Storybook `App/Courses/CoursesHomeView`에서 확인합니다.
 */
export default async function CoursesPage({ searchParams }: PageProps<'/courses'>) {
  const params = await searchParams;
  const query = normalizeCourseQuery(params.q);
  const filters = normalizeCourseFilters(params);
  const sort = normalizeCourseSort(params.sort);

  if (query || getCourseFilterCount(filters) > 0) {
    return (
      <CoursesSearchView
        initialFilters={filters}
        key={JSON.stringify([query, filters, sort])}
        query={query}
        sort={sort}
      />
    );
  }

  return (
    <CoursesHomeView popularCourses={popularCourses} recommendedCourses={recommendedCourses} />
  );
}
