'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';

import { courseSearchQueryOptions } from '../_api/course-search';
import {
  type CourseFilterState,
  type CourseSort,
  getCourseSearchHref,
  validateCourseFilters,
} from '../_model/course-filters';
import type { CourseViewer } from '../_model/course-home';
import { useCourseRegions } from '../_model/use-course-regions';
import type { CourseSearchPanel } from './course-search-controls';
import { CourseSearchResults } from './course-search-results';
import { CoursesTopHeader } from './courses-top-header';

export interface CoursesSearchViewProps {
  query: string;
  /** URL에서 형식만 검사한 필터입니다. 지역 목록을 받은 뒤 다시 검증합니다. */
  initialFilters: CourseFilterState;
  sort: CourseSort;
  /** Storybook에서 사용자 상태를 지정할 때 씁니다. */
  viewer?: CourseViewer;
}

/** 검색어나 필터가 있을 때의 코스 탭 화면입니다. */
export function CoursesSearchView({ query, initialFilters, sort, viewer }: CoursesSearchViewProps) {
  const router = useRouter();
  const { regionsQuery, regions } = useCourseRegions();
  const [openPanel, setOpenPanel] = useState<CourseSearchPanel | null>(null);
  const editTriggerRef = useRef<HTMLElement | null>(null);
  const needsRegions = initialFilters.regions.length > 0;
  const regionsReady = !needsRegions || regions !== undefined;
  const filters = validateCourseFilters(initialFilters, regions);
  const coursesQuery = useQuery({
    ...courseSearchQueryOptions({ query, filters, sort, regions: regions ?? [] }),
    enabled: regionsReady,
  });
  const isRegionsError = needsRegions && !regions && regionsQuery.isError;

  function search(nextQuery: string, nextFilters: CourseFilterState, nextSort = sort) {
    router.push(getCourseSearchHref(nextQuery, nextFilters, nextSort));
  }

  return (
    <>
      <CoursesTopHeader
        filters={filters}
        onOpenPanelChange={setOpenPanel}
        openPanel={openPanel}
        query={query}
        returnFocusRef={editTriggerRef}
        sort={sort}
        viewer={viewer}
      />
      <CourseSearchResults
        courses={coursesQuery.data ?? []}
        filters={filters}
        isError={isRegionsError || coursesQuery.isError}
        isLoading={!isRegionsError && (!regionsReady || coursesQuery.isPending)}
        onCourseClick={(course) => router.push(`/courses/${encodeURIComponent(course.id)}`)}
        onEditFilters={() => {
          editTriggerRef.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
          setOpenPanel('region');
        }}
        onRetry={() => {
          if (isRegionsError) void regionsQuery.refetch();
          else void coursesQuery.refetch();
        }}
        onSearch={(nextQuery, nextFilters) => search(nextQuery, nextFilters)}
        onSortChange={(nextSort) => search(query, filters, nextSort)}
        query={query}
        regions={regions ?? []}
        sort={sort}
      />
    </>
  );
}
