'use client';

import type { UseQueryResult } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { type RefObject, useRef, useState } from 'react';

import type { RegionOption } from '@/features/region-filter';
import type { Region } from '@/shared/api';
import { Button, SearchBar } from '@/shared/ui';

import {
  type CourseFilterState,
  type CourseSort,
  emptyCourseFilters,
  getCourseRegionCount,
  getCourseSearchHref,
} from '../_model/course-filters';
import { useCourseRegions } from '../_model/use-course-regions';
import { CourseFilterBar, type CourseFilterTab } from './course-filter-bar';
import { CourseFilterModal } from './course-filter-modal';
import { CourseSearchSuggestionPopup } from './course-search-suggestion-popup';

/** 헤더 검색 영역에서 열 수 있는 팝업입니다. */
export type CourseSearchPanel = 'search' | CourseFilterTab;

export interface CourseSearchControlsProps {
  /** 적용된 검색어 */
  query?: string;
  /** 적용된 필터 */
  filters?: CourseFilterState;
  /** 적용된 정렬. 새로 검색해도 유지합니다. */
  sort?: CourseSort;
  /** 결과 화면처럼 바깥에서 팝업을 열어야 할 때 넘깁니다. 없으면 스스로 관리합니다. */
  openPanel?: CourseSearchPanel | null;
  onOpenPanelChange?: (panel: CourseSearchPanel | null) => void;
  /** 바깥(예: 빈 결과의 [필터 수정])에서 연 팝업을 닫을 때 포커스를 돌려줄 요소 */
  returnFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * 코스 헤더의 검색창과 필터 바입니다.
 *
 * 검색창을 누르면 자동완성 팝업, 필터 탭을 누르면 필터 팝업을 엽니다. 검색이나 [코스 보기]를 누르면
 * 검색어와 필터를 `/courses` URL에 담아 이동하므로 새로고침·뒤로 가기에도 조건이 유지됩니다.
 */
export function CourseSearchControls({
  query = '',
  filters = emptyCourseFilters,
  sort = 'POPULAR',
  openPanel: controlledPanel,
  onOpenPanelChange,
  returnFocusRef,
}: CourseSearchControlsProps) {
  const router = useRouter();
  const { regionsQuery, regions } = useCourseRegions();
  const [queryDraft, setQueryDraft] = useState(query);
  const [internalPanel, setInternalPanel] = useState<CourseSearchPanel | null>(null);
  const openPanel = controlledPanel !== undefined ? controlledPanel : internalPanel;
  const lastTriggerRef = useRef<CourseSearchPanel>('search');
  const searchTriggerRef = useRef<HTMLDivElement>(null);
  const regionTabRef = useRef<HTMLButtonElement>(null);
  const conceptTabRef = useRef<HTMLButtonElement>(null);
  const durationTabRef = useRef<HTMLButtonElement>(null);
  const ignoreRestoredFocus = useRef(false);
  const tabRefs = { region: regionTabRef, concept: conceptTabRef, duration: durationTabRef };
  // 검색어를 비우고 검색하면 적용된 검색어를 지워 검색 전(필터만 있으면 필터 결과, 없으면 코스 홈)으로 돌아간다.
  // 지울 검색어도 없으면 검색할 것이 없으므로 막는다.
  const canSearch = Boolean(queryDraft.trim() || query);

  function setOpenPanel(panel: CourseSearchPanel | null) {
    if (controlledPanel === undefined) setInternalPanel(panel);
    onOpenPanelChange?.(panel);
  }

  /** 검색창이나 필터 탭에 맞는 팝업을 연다. 팝업을 닫으며 포커스를 돌려줄 때는 다시 열지 않는다. */
  function open(panel: CourseSearchPanel) {
    if (ignoreRestoredFocus.current) {
      ignoreRestoredFocus.current = false;
      return;
    }
    lastTriggerRef.current = panel;
    if (returnFocusRef) returnFocusRef.current = null;
    setOpenPanel(panel);
  }

  /**
   * 팝업을 닫고 `returnTab`(활성 탭을 다시 눌러 닫은 경우) 또는 팝업을 연 곳으로 포커스를 돌려준다.
   * @param returnTab 포커스를 돌려줄 필터 탭
   */
  function close(returnTab?: CourseFilterTab) {
    const target = returnTab ?? lastTriggerRef.current;
    const externalTrigger = returnTab ? null : returnFocusRef?.current;
    if (returnFocusRef) returnFocusRef.current = null;
    ignoreRestoredFocus.current = true;
    setOpenPanel(null);
    requestAnimationFrame(() => {
      if (externalTrigger?.isConnected) externalTrigger.focus();
      else if (target === 'search') searchTriggerRef.current?.querySelector('input')?.focus();
      else tabRefs[target].current?.focus();
      ignoreRestoredFocus.current = false;
    });
  }

  /** 검색어와 필터를 적용해 결과 화면(조건이 없으면 코스 홈)으로 이동한다. */
  function submit(nextQuery: string, nextFilters: CourseFilterState) {
    close();
    router.push(getCourseSearchHref(nextQuery, nextFilters, sort));
  }

  return (
    <div className="flex w-full max-w-search-bar-width flex-col gap-12">
      <div
        className="w-full"
        onClick={(event) => {
          if (event.target instanceof HTMLInputElement) open('search');
        }}
        onFocus={(event) => {
          if (event.target instanceof HTMLInputElement) open('search');
        }}
        ref={searchTriggerRef}
      >
        <SearchBar
          className="w-full"
          onSearch={() => submit(queryDraft, filters)}
          onValueChange={setQueryDraft}
          placeholder="검색어를 입력해주세요"
          searchDisabled={!canSearch}
          value={queryDraft}
        />
      </div>
      <CourseFilterBar
        counts={{
          region: getCourseRegionCount(filters),
          concept: filters.conceptIds.length,
          duration: filters.durationId ? 1 : 0,
        }}
        onTabClick={open}
        tabRefs={tabRefs}
      />

      {openPanel === 'search' ? (
        <CourseSearchSuggestionPopup
          onClose={close}
          onQueryChange={setQueryDraft}
          onSearch={() => submit(queryDraft, filters)}
          onSelect={(course) => {
            close();
            router.push(`/courses/${encodeURIComponent(course.id)}`);
          }}
          query={queryDraft}
          searchDisabled={!canSearch}
        />
      ) : openPanel ? (
        <CourseFilterModal
          initialFilters={filters}
          initialTab={openPanel}
          onClose={close}
          onSubmit={submit}
          query={queryDraft}
          regionNotice={<CourseRegionNotice regions={regions} regionsQuery={regionsQuery} />}
          regions={regions ?? []}
          regionsReady={regions !== undefined}
        />
      ) : null}
    </div>
  );
}

interface CourseRegionNoticeProps {
  regions: readonly RegionOption[] | undefined;
  regionsQuery: Pick<UseQueryResult<Region[]>, 'isError' | 'refetch'>;
}

/** 지역 목록을 받는 중·실패·빈 목록일 때 지역 열 위에 안내합니다. */
export function CourseRegionNotice({ regions, regionsQuery }: CourseRegionNoticeProps) {
  if (regions && regions.length > 0) return null;
  if (regions) {
    return (
      <p className="py-16 text-caption-c2 text-text-tertiary" role="status">
        등록된 지역이 없어요.
      </p>
    );
  }
  return (
    <div
      className="flex min-h-48 flex-col items-center justify-center gap-12 py-16 text-caption-c2 text-text-tertiary"
      role={regionsQuery.isError ? 'alert' : 'status'}
    >
      <p>
        {regionsQuery.isError ? '지역 정보를 불러오지 못했어요.' : '지역 정보를 불러오고 있어요.'}
      </p>
      {regionsQuery.isError ? (
        <Button onClick={() => void regionsQuery.refetch()} size="sm">
          다시 시도
        </Button>
      ) : null}
    </div>
  );
}
