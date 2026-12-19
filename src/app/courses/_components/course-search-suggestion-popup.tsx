'use client';

import { Dialog } from '@base-ui/react/dialog';
import { useInfiniteQuery } from '@tanstack/react-query';

import { useSessionStore } from '@/app/_model/session-store';
import { Button, Icon, ModalBackdrop, ModalTitle, SearchBar } from '@/shared/ui';

import { courseSuggestionSourceQueryOptions } from '../_api/course-search';
import { type CourseSummary, uniqueCoursesById } from '../_model/course';
import { getCourseSuggestions, MAX_COURSE_SUGGESTIONS } from '../_model/course-filters';
import { useFetchRemainingPages } from '../_model/use-fetch-remaining-pages';

export interface CourseSearchSuggestionPopupProps {
  query: string;
  onQueryChange: (query: string) => void;
  /** 엔터·돋보기로 검색합니다. 빈 검색어면 적용된 검색어를 지웁니다. */
  onSearch: () => void;
  searchDisabled?: boolean;
  onClose: () => void;
  onSelect: (course: CourseSummary) => void;
}

/** 코스 검색어 자동완성 팝업입니다. 항목을 고르면 코스 상세로 갑니다. */
export function CourseSearchSuggestionPopup({
  query,
  onQueryChange,
  onSearch,
  onClose,
  onSelect,
  searchDisabled = false,
}: CourseSearchSuggestionPopupProps) {
  const normalizedQuery = query.trim();
  const memberId = useSessionStore((state) => state.member?.memberId) ?? '';
  const enabled = normalizedQuery.length > 0;
  // 코스 검색 API가 없어서 인기순 목록을 페이지로 받아 두고 입력할 때마다 그 안에서 고릅니다.
  // 받은 페이지에서 자동완성 개수를 채우면 다음 페이지는 받지 않습니다.
  const suggestionsQuery = useInfiniteQuery({
    ...courseSuggestionSourceQueryOptions(memberId),
    enabled,
  });
  const loadedCourses = uniqueCoursesById(
    suggestionsQuery.data?.pages.flatMap((page) => page.content) ?? [],
  );
  const suggestions = getCourseSuggestions(loadedCourses, normalizedQuery);
  useFetchRemainingPages(suggestionsQuery, enabled && suggestions.length < MAX_COURSE_SUGGESTIONS);
  const isSearching =
    suggestionsQuery.isPending ||
    (suggestionsQuery.hasNextPage && !suggestionsQuery.isFetchNextPageError);
  const retrySuggestions = () => {
    if (suggestionsQuery.isFetchNextPageError) void suggestionsQuery.fetchNextPage();
    else void suggestionsQuery.refetch();
  };

  return (
    <Dialog.Root
      disablePointerDismissal={false}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      open
    >
      <Dialog.Portal>
        <ModalBackdrop />
        <Dialog.Popup
          className="fixed top-[calc(var(--spacing-header-height)_+_var(--spacing-18))] left-1/2 z-50 flex max-h-[calc(100dvh_-_var(--spacing-header-height)_-_var(--spacing-18)_-_var(--spacing-24))] w-search-bar-width max-w-[calc(100vw_-_32px)] -translate-x-1/2 flex-col gap-12 overflow-hidden outline-none"
          data-slot="course-search-suggestion-popup"
          finalFocus={false}
        >
          <ModalTitle className="sr-only">코스 검색 제안</ModalTitle>
          <SearchBar
            autoFocus
            className="shrink-0"
            onSearch={onSearch}
            onValueChange={onQueryChange}
            placeholder="검색어를 입력해주세요"
            searchDisabled={searchDisabled}
            value={query}
          />
          <div className="max-h-[402px] min-h-0 overflow-y-auto rounded-3xl bg-surface-default p-18">
            <p className="py-12 pl-16 text-caption-c1 text-text-muted">코스</p>
            {suggestionsQuery.isError && suggestions.length === 0 ? (
              <div className="flex flex-col items-center gap-12 px-16 py-24" role="alert">
                <p className="text-body-b3 text-text-muted">검색 제안을 불러오지 못했어요.</p>
                <Button onClick={retrySuggestions} size="sm">
                  다시 시도
                </Button>
              </div>
            ) : normalizedQuery && suggestions.length === 0 && isSearching ? (
              <p className="px-16 py-24 text-body-b3 text-text-muted" role="status">
                코스를 검색하고 있어요.
              </p>
            ) : suggestions.length > 0 ? (
              <ul aria-label="코스 검색 제안">
                {suggestions.map((course) => (
                  <li key={course.id}>
                    <button
                      className="flex h-[var(--td-number-72)] w-full cursor-pointer items-center gap-16 rounded-xl px-16 text-left outline-none hover:bg-surface-subtle focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-inset"
                      onClick={() => onSelect(course)}
                      type="button"
                    >
                      <span className="flex size-40 shrink-0 items-center justify-center rounded-full bg-surface-subtle">
                        <Icon name="search" size={24} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-4">
                        <span className="truncate text-body-b1 text-text-primary">
                          {course.title}
                        </span>
                        <span className="truncate text-body-b3 text-text-muted">
                          {course.region} · {course.durationLabel}
                        </span>
                      </span>
                      {course.concepts[0] ? (
                        <span className="shrink-0 rounded-md bg-surface-brand-light px-12 py-4 text-caption-c1 text-text-brand">
                          {course.concepts[0]}
                        </span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-16 py-24 text-body-b3 text-text-muted" role="status">
                {normalizedQuery ? '검색한 코스가 없어요.' : '코스 이름이나 지역을 입력해주세요.'}
              </p>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
