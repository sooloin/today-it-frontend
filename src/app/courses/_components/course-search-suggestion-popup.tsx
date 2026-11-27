'use client';

import { Dialog } from '@base-ui/react/dialog';
import { useQuery } from '@tanstack/react-query';

import { Button, Icon, ModalBackdrop, ModalTitle, SearchBar } from '@/shared/ui';

import { courseSuggestionQueryOptions } from '../_api/course-search';
import type { CourseSummary } from '../_model/course';

export interface CourseSearchSuggestionPopupProps {
  /** 현재 검색어 입력값 */
  query: string;
  onQueryChange: (query: string) => void;
  /** 검색 실행(엔터·돋보기) 핸들러. 빈 검색어면 적용된 검색어를 지웁니다. */
  onSearch: () => void;
  /** 검색을 막을지 여부. 입력도, 지울 검색어도 없을 때 `true`입니다. */
  searchDisabled?: boolean;
  onClose: () => void;
  /** 자동완성 코스를 고르면 호출합니다. */
  onSelect: (course: CourseSummary) => void;
}

/**
 * 코스 검색창을 누르면 열리는 검색어 자동완성 팝업입니다.
 *
 * 피그마 `Search/Autocomplete`(코스)를 따라 "코스" 구역 아래에 제목, 지역 · 소요 시간, 콘셉트 태그를
 * 보여 줍니다. 항목을 고르면 코스 상세로 가고, 엔터나 돋보기를 누르면 검색 결과로 갑니다.
 * 검색어를 비우고 검색하면 검색 전 화면으로 돌아갑니다.
 */
export function CourseSearchSuggestionPopup({
  query,
  onQueryChange,
  onSearch,
  onClose,
  onSelect,
  searchDisabled = false,
}: CourseSearchSuggestionPopupProps) {
  const normalizedQuery = query.trim();
  const suggestionsQuery = useQuery(courseSuggestionQueryOptions(query));
  const suggestions = normalizedQuery ? (suggestionsQuery.data ?? []) : [];
  const isUpdating = suggestionsQuery.isPlaceholderData;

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
                <Button onClick={() => void suggestionsQuery.refetch()} size="sm">
                  다시 시도
                </Button>
              </div>
            ) : normalizedQuery && suggestionsQuery.isPending ? (
              <p className="px-16 py-24 text-body-b3 text-text-muted" role="status">
                코스를 검색하고 있어요.
              </p>
            ) : suggestions.length > 0 ? (
              <ul aria-busy={isUpdating || undefined} aria-label="코스 검색 제안">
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
