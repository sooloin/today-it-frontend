'use client';

import { Select } from '@base-ui/react/select';
import Image from 'next/image';
import { useId, useState } from 'react';

import type { RegionOption } from '@/features/region-filter';
import {
  Button,
  CourseListItem,
  FilterAccordion,
  Icon,
  LoadMoreButton,
  ScrollTopButton,
} from '@/shared/ui';

import {
  type CourseSummary,
  formatCourseDate,
  getCourseCardTags,
  getCourseNeighborhood,
} from '../_model/course';
import {
  type CourseFilterState,
  type CourseSort,
  courseSortOptions,
  emptyCourseFilters,
  getCourseFilterCount,
} from '../_model/course-filters';
import { CourseFilterChips } from './course-filter-chips';

/** 한 번에 보여 주는 코스 수입니다. */
const PAGE_SIZE = 8;

export interface CourseSearchResultsProps {
  query: string;
  filters: CourseFilterState;
  regions: readonly RegionOption[];
  sort: CourseSort;
  /** 지금까지 받은 코스 (정렬 완료) */
  courses: readonly CourseSummary[];
  /** 조건에 맞는 전체 코스 수 */
  totalCount: number;
  /** 서버에 아직 받지 않은 페이지가 있는지 여부 */
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  /** 다음 페이지를 받습니다. */
  onLoadMore: () => void;
  onSortChange: (sort: CourseSort) => void;
  /** 둘 다 비면 코스 홈으로 갑니다. */
  onSearch: (query: string, filters: CourseFilterState) => void;
  onEditFilters: () => void;
  onCourseClick: (course: CourseSummary) => void;
}

/** 코스 검색·필터 결과 화면입니다 (로딩·빈 결과·오류 포함). */
export function CourseSearchResults({
  query,
  filters,
  regions,
  sort,
  courses,
  totalCount,
  hasNextPage,
  isFetchingNextPage,
  isLoading,
  isError,
  onRetry,
  onLoadMore,
  onSortChange,
  onSearch,
  onEditFilters,
  onCourseClick,
}: CourseSearchResultsProps) {
  const titleId = useId();
  const filtersId = useId();
  const hasQuery = Boolean(query.trim());
  const filterCount = getCourseFilterCount(filters);
  const hasFilters = filterCount > 0;
  const [filtersExpanded, setFiltersExpanded] = useState(!hasQuery);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const visibleCourses = courses.slice(0, visibleCount);
  const heading = hasQuery ? `‘${query.trim()}’ 검색 결과` : '필터 검색 결과';
  const isEmpty = !isLoading && !isError && courses.length === 0;
  const hasMore = visibleCount < courses.length || hasNextPage;
  const showActions = !isError && !isEmpty;

  /** 필터가 있으면 필터만, 없으면 검색어를 초기화합니다. */
  function reset() {
    if (hasFilters) onSearch(query, emptyCourseFilters);
    else onSearch('', filters);
  }

  if (isError) {
    return (
      <main className="mx-auto flex w-full max-w-[calc(var(--spacing-header-width)+48px)] flex-1 flex-col px-24 pt-48 pb-96">
        <section
          aria-labelledby={titleId}
          className="flex h-[376px] w-full flex-col items-center justify-center gap-24 sm:my-96"
          data-slot="course-search-error-state"
          role="alert"
        >
          <Icon className="text-icon-error" name="info" size={36} tone="inherit" />
          <div className="flex flex-col items-center gap-8 text-center">
            <h1 className="text-heading-h3 text-text-primary" id={titleId}>
              코스를 불러오지 못했어요
            </h1>
            <p className="text-body-b2 text-text-muted">
              요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.
            </p>
          </div>
          <Button onClick={onRetry} size="md">
            다시 시도
          </Button>
        </section>
      </main>
    );
  }

  return (
    <>
      <main className="mx-auto flex w-full max-w-[calc(var(--spacing-header-width)+48px)] flex-1 flex-col px-24 pt-48 pb-96">
        <section aria-labelledby={titleId} className="flex flex-1 flex-col gap-28">
          <div className="flex flex-wrap items-end justify-between gap-16">
            <div className="flex min-w-0 flex-col gap-8">
              <h1 className="text-heading-h2 break-all text-text-primary" id={titleId}>
                {heading}
              </h1>
              <p aria-live="polite" className="text-body-b3 text-text-tertiary">
                {isLoading ? '코스를 찾고 있어요' : `${totalCount}개의 코스를 찾았어요`}
              </p>
            </div>
            {showActions ? (
              <div className="flex items-center gap-24">
                <CourseSortSelect onValueChange={onSortChange} value={sort} />
                <button
                  className="inline-flex min-h-24 shrink-0 cursor-pointer items-center gap-4 rounded-sm text-caption-c1 text-text-secondary outline-none focus-visible:ring-2 focus-visible:ring-border-active focus-visible:ring-offset-2"
                  onClick={reset}
                  type="button"
                >
                  <Icon name="refresh" size={16} />
                  {hasFilters ? '필터 초기화' : '검색 초기화'}
                </button>
              </div>
            ) : null}
          </div>

          {hasFilters && !isEmpty ? (
            <div className="flex flex-col gap-8">
              <FilterAccordion
                aria-controls={filtersId}
                className="self-start"
                count={filterCount}
                label="선택한 필터"
                onOpenChange={setFiltersExpanded}
                open={filtersExpanded}
              />
              <div hidden={!filtersExpanded} id={filtersId}>
                <div aria-label="선택한 필터" className="flex flex-wrap gap-8" role="group">
                  <CourseFilterChips
                    filters={filters}
                    onChange={(next) => onSearch(query, next)}
                    regions={regions}
                  />
                </div>
              </div>
            </div>
          ) : null}

          {isLoading ? (
            <div
              aria-label="코스 불러오는 중"
              className="grid grid-cols-1 gap-x-32 gap-y-48 sm:grid-cols-2 lg:grid-cols-4"
              role="status"
            >
              {Array.from({ length: PAGE_SIZE }, (_, index) => (
                <CourseListItemSkeleton key={index} />
              ))}
            </div>
          ) : isEmpty ? (
            <CourseSearchEmptyState
              onEditFilters={onEditFilters}
              onReset={reset}
              type={hasFilters ? 'filter' : 'search'}
            />
          ) : (
            <div className="flex flex-col gap-48">
              <h2 className="sr-only">검색된 코스 목록</h2>
              <ul className="grid grid-cols-1 gap-x-32 gap-y-48 sm:grid-cols-2 lg:grid-cols-4">
                {visibleCourses.map((course, index) => (
                  <li key={course.id}>
                    <CourseListItem
                      date={formatCourseDate(course.publishedAt)}
                      image={
                        course.coverImageSrc ? (
                          <Image
                            alt=""
                            className="object-cover"
                            fill
                            loading={index < 4 ? 'eager' : 'lazy'}
                            sizes="(min-width: 1024px) 312px, (min-width: 640px) 50vw, 100vw"
                            src={course.coverImageSrc}
                          />
                        ) : undefined
                      }
                      likes={course.likeCount}
                      name={course.title}
                      onClick={() => onCourseClick(course)}
                      region={getCourseNeighborhood(course.region)}
                      size="sm"
                      tags={getCourseCardTags(course)}
                    />
                  </li>
                ))}
              </ul>
              {hasMore ? (
                <LoadMoreButton
                  className="self-center"
                  count={`${visibleCourses.length} / ${totalCount}`}
                  disabled={isFetchingNextPage}
                  onClick={() => {
                    // 받은 코스로 다음 8개를 채울 수 없으면 서버에서 다음 페이지를 받습니다.
                    if (visibleCount + PAGE_SIZE > courses.length && hasNextPage) onLoadMore();
                    // 다음 페이지 요청이 실패한 뒤 다시 눌러도 받은 개수보다 한 번 분량 이상 앞서가지 않게 합니다.
                    setVisibleCount((count) =>
                      Math.min(count + PAGE_SIZE, courses.length + PAGE_SIZE),
                    );
                  }}
                />
              ) : null}
            </div>
          )}
        </section>
      </main>
      {/* 피그마 빈 결과·오류 화면에는 TOP 버튼이 없습니다. */}
      {!isLoading && !isEmpty ? <ScrollTopButton /> : null}
    </>
  );
}

interface CourseSortSelectProps {
  value: CourseSort;
  onValueChange: (value: CourseSort) => void;
}

/** 인기순·최신 등록순 정렬입니다. */
function CourseSortSelect({ value, onValueChange }: CourseSortSelectProps) {
  return (
    <Select.Root
      items={courseSortOptions}
      onValueChange={(next) => {
        if (next) onValueChange(next);
      }}
      value={value}
    >
      <Select.Trigger
        aria-label="코스 정렬"
        className="group inline-flex min-h-24 cursor-pointer items-center gap-4 rounded-sm text-caption-c1 text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-active"
      >
        <Select.Value />
        <Select.Icon>
          <Icon className="group-data-popup-open:rotate-180" name="chevron-down" size={16} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner align="end" alignItemWithTrigger={false} className="z-50" sideOffset={8}>
          <Select.Popup className="w-dropdown-panel-width overflow-hidden rounded-xl border-sm border-border-default bg-surface-default py-8 shadow-dropdown outline-none">
            <Select.List>
              {courseSortOptions.map((option) => (
                <Select.Item
                  className="flex h-option-row cursor-pointer items-center justify-between gap-16 px-16 text-caption-c1 text-text-secondary outline-none data-highlighted:bg-state-hover data-selected:bg-state-selected data-selected:text-text-primary"
                  key={option.value}
                  value={option.value}
                >
                  <Select.ItemText>{option.label}</Select.ItemText>
                  <Select.ItemIndicator>
                    <Icon name="check" size={24} />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

interface CourseSearchEmptyStateProps {
  type: 'filter' | 'search';
  onEditFilters: () => void;
  onReset: () => void;
}

/** 필터 결과 없음 / 검색 결과 없음 상태입니다. */
function CourseSearchEmptyState({ type, onEditFilters, onReset }: CourseSearchEmptyStateProps) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="flex h-[376px] w-full flex-col items-center justify-center gap-24 text-center"
      data-slot="course-search-empty-state"
    >
      <Icon name="search-off" size={36} />
      <div className="flex flex-col items-center gap-8">
        <h2 className="text-heading-h3 text-text-primary" id={titleId}>
          {type === 'filter' ? '선택한 조건에 맞는 코스가 없어요' : '검색 결과가 없어요'}
        </h2>
        <p className="text-body-b2 text-text-muted">
          {type === 'filter' ? '필터를 수정하거나 초기화해 보세요' : '다른 검색어를 입력해보세요'}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-16">
        {type === 'filter' ? (
          <>
            <Button onClick={onEditFilters} size="md">
              필터 수정
            </Button>
            <Button onClick={onReset} size="md">
              필터 초기화
            </Button>
          </>
        ) : (
          <Button onClick={onReset} size="md">
            검색 초기화
          </Button>
        )}
      </div>
    </section>
  );
}

/** 결과 카드 로딩 모양입니다. */
function CourseListItemSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex min-h-[376px] flex-col rounded-xl bg-surface-default px-12 pt-12 pb-8 shadow-md"
      data-slot="course-list-item-skeleton"
    >
      <div className="h-[224px] rounded-lg bg-surface-subtle" />
      <div className="flex flex-col gap-8 px-8 pt-16 pb-8">
        <div className="h-[22px] w-[180px] max-w-full rounded-lg bg-surface-subtle" />
        <div className="h-16 w-[72px] rounded-lg bg-surface-subtle" />
        <div className="h-[22px] w-[120px] rounded-lg bg-surface-subtle" />
        <div className="h-16 w-full rounded-lg bg-surface-subtle" />
      </div>
    </div>
  );
}
