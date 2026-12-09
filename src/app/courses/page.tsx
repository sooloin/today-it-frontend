import type { Metadata } from 'next';

import { CoursesHomeView } from './_components/courses-home-view';
import { CoursesSearchView } from './_components/courses-search-view';
import {
  getCourseFilterCount,
  normalizeCourseFilters,
  normalizeCourseQuery,
  normalizeCourseSort,
} from './_model/course-filters';

export const metadata: Metadata = {
  title: '코스 | ToDayIt',
  description: '취향에 맞는 코스와 지금 인기있는 코스를 둘러보세요.',
};

/**
 * 검색어나 필터가 있으면 검색 결과, 없으면 코스 홈을 보여 줍니다.
 * 코스 홈 목록은 로그인 회원의 추천 조회에 토큰이 필요해서 브라우저에서 불러옵니다.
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

  return <CoursesHomeView />;
}
