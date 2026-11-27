'use client';

import { Dialog } from '@base-ui/react/dialog';
import { type ReactNode, useRef, useState } from 'react';

import { RegionFilterColumns, type RegionOption } from '@/features/region-filter';
import { cn } from '@/shared/lib';
import { Button, Chip, Icon, ModalBackdrop, ModalTitle } from '@/shared/ui';

import {
  courseConcepts,
  courseDurations,
  type CourseFilterState,
  emptyCourseFilters,
  getCourseFilterCount,
  getCourseRegionCount,
  getCourseRegionGuard,
  MAX_COURSE_CONCEPTS,
  MAX_COURSE_FILTERS,
  setCourseDuration,
  toggleCourseConcept,
  validateCourseFilters,
} from '../_model/course-filters';
import { CourseFilterBar, type CourseFilterTab } from './course-filter-bar';
import { CourseFilterChips } from './course-filter-chips';

export interface CourseFilterModalProps {
  /** 적용된 필터. 팝업 안에서는 임시로 고치고 [코스 보기]를 눌러야 적용됩니다. */
  initialFilters: CourseFilterState;
  initialTab?: CourseFilterTab;
  /** 현재 검색어 입력값. [코스 보기]를 누르면 함께 적용됩니다. */
  query: string;
  regions: readonly RegionOption[];
  /** 지역 목록을 받기 전이면 `false`입니다. */
  regionsReady?: boolean;
  /** 지역 목록 로딩·오류·빈 목록 안내 */
  regionNotice?: ReactNode;
  onClose: (returnTab?: CourseFilterTab) => void;
  onSubmit: (query: string, filters: CourseFilterState) => void;
}

/**
 * 코스 지역·콘셉트·시간 조건을 고르는 필터 팝업입니다.
 *
 * 피그마 `Search/Search Modal`(코스 필터 조회)을 따릅니다. 배경을 어둡게 하고 필터 바를 위에 다시 보여 주며,
 * 활성 탭을 다시 누르면 팝업을 닫고 그 탭으로 포커스를 돌려줍니다. 선택은 지역 3개(시/군/구),
 * 콘셉트 2개, 시간 1개, 전체 6개까지입니다.
 */
export function CourseFilterModal({
  initialFilters,
  initialTab = 'region',
  query,
  regions,
  regionsReady = true,
  regionNotice,
  onClose,
  onSubmit,
}: CourseFilterModalProps) {
  const regionTabRef = useRef<HTMLButtonElement>(null);
  const conceptTabRef = useRef<HTMLButtonElement>(null);
  const durationTabRef = useRef<HTMLButtonElement>(null);
  const tabRefs = { region: regionTabRef, concept: conceptTabRef, duration: durationTabRef };
  const [activeTab, setActiveTab] = useState<CourseFilterTab>(initialTab);
  const [draft, setDraft] = useState<CourseFilterState | null>(null);
  const draftFilters = validateCourseFilters(
    draft ?? initialFilters,
    regionsReady ? regions : undefined,
  );
  const selectedCount = getCourseFilterCount(draftFilters);
  // 피그마 주석: 선택한 필터가 있을 때만 [코스 보기]를 누를 수 있다.
  const canSubmit = selectedCount > 0 && regionsReady;

  function submit() {
    if (canSubmit) onSubmit(query, draftFilters);
  }

  return (
    <Dialog.Root
      disablePointerDismissal={false}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      open
    >
      <Dialog.Portal>
        <ModalBackdrop />
        <Dialog.Popup
          className="fixed top-[calc(var(--spacing-header-height)_+_var(--spacing-18)_+_var(--spacing-search-bar-height)_+_var(--spacing-12))] left-1/2 z-50 flex max-h-[calc(100dvh_-_var(--spacing-header-height)_-_var(--spacing-18)_-_var(--spacing-search-bar-height)_-_var(--spacing-12)_-_var(--spacing-24))] w-search-bar-width max-w-[calc(100vw_-_32px)] -translate-x-1/2 flex-col gap-12 overflow-hidden transition-opacity duration-150 outline-none data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none"
          data-slot="course-filter-modal"
          finalFocus={false}
          initialFocus={tabRefs[initialTab]}
        >
          <ModalTitle className="sr-only">코스 필터</ModalTitle>
          <CourseFilterBar
            activeTab={activeTab}
            counts={{
              region: getCourseRegionCount(draftFilters),
              concept: draftFilters.conceptIds.length,
              duration: draftFilters.durationId ? 1 : 0,
            }}
            onTabClick={(tab) => {
              if (tab === activeTab) onClose(tab);
              else setActiveTab(tab);
            }}
            tabRefs={tabRefs}
          />

          <div
            className={cn(
              'flex min-h-0 w-full flex-col overflow-hidden rounded-3xl bg-surface-default',
              activeTab === 'region' && 'sm:h-[634px]',
            )}
            data-slot="course-filter-panel"
          >
            <div
              aria-label={`${{ region: '지역', concept: '콘셉트', duration: '소요 시간' }[activeTab]} 선택 목록`}
              className="min-h-0 flex-1 overflow-y-auto px-24 pt-28 outline-none focus-visible:ring-2 focus-visible:ring-border-active focus-visible:ring-inset sm:px-32"
              role="region"
              tabIndex={0}
            >
              {activeTab === 'region' ? (
                <div className="flex flex-col gap-20">
                  {regionNotice}
                  <RegionFilterColumns
                    isAllowed={getCourseRegionGuard(draftFilters)}
                    onChange={(next) => setDraft({ ...draftFilters, regions: next })}
                    regions={regions}
                    selections={draftFilters.regions}
                  />
                </div>
              ) : activeTab === 'concept' ? (
                <FilterGroup hint={`최대 ${MAX_COURSE_CONCEPTS}개 선택`} label="콘셉트">
                  {courseConcepts.map((concept) => {
                    const isSelected = draftFilters.conceptIds.includes(concept.id);
                    return (
                      <Chip
                        aria-label={`${concept.label} 콘셉트 선택`}
                        disabled={
                          !isSelected &&
                          toggleCourseConcept(draftFilters, concept.id) === draftFilters
                        }
                        key={concept.id}
                        onPressedChange={() =>
                          setDraft(toggleCourseConcept(draftFilters, concept.id))
                        }
                        pressed={isSelected}
                      >
                        {concept.label}
                      </Chip>
                    );
                  })}
                </FilterGroup>
              ) : (
                <FilterGroup hint="선택한 시간대의 코스만 보여요" label="소요 시간">
                  <Chip
                    aria-label="소요 시간 전체"
                    onPressedChange={() => setDraft(setCourseDuration(draftFilters, null))}
                    pressed={draftFilters.durationId === null}
                  >
                    전체
                  </Chip>
                  {courseDurations.map((duration) => (
                    <Chip
                      aria-label={`${duration.label} 선택`}
                      disabled={
                        draftFilters.durationId !== duration.id &&
                        setCourseDuration(draftFilters, duration.id) === draftFilters
                      }
                      key={duration.id}
                      onPressedChange={() => setDraft(setCourseDuration(draftFilters, duration.id))}
                      pressed={draftFilters.durationId === duration.id}
                    >
                      {duration.label}
                    </Chip>
                  ))}
                </FilterGroup>
              )}
            </div>

            <div className="shrink-0 px-24 pt-20 pb-28 sm:px-32">
              <div className="flex flex-col gap-20">
                <div className="flex shrink-0 flex-col gap-12" data-slot="selected-filter-section">
                  <p
                    aria-live="polite"
                    className="flex h-[18px] shrink-0 items-center gap-8 text-caption-c1 text-text-tertiary"
                  >
                    <span>선택한 필터</span>
                    <span className="text-caption-c2 text-text-muted">
                      {selectedCount} / {MAX_COURSE_FILTERS}
                    </span>
                  </p>
                  <div
                    aria-label={selectedCount > 0 ? '선택한 필터 목록' : undefined}
                    className={cn(
                      'shrink-0 overflow-y-auto outline-none focus-visible:ring-2 focus-visible:ring-border-active focus-visible:ring-inset',
                      activeTab === 'region' ? 'h-[84px]' : 'min-h-36',
                    )}
                    data-slot="selected-filters"
                    role={selectedCount > 0 ? 'region' : undefined}
                    tabIndex={selectedCount > 0 ? 0 : undefined}
                  >
                    <div className="flex flex-wrap gap-x-8 gap-y-12">
                      {regionsReady ? (
                        <CourseFilterChips
                          filters={draftFilters}
                          onChange={setDraft}
                          regions={regions}
                        />
                      ) : (
                        <p className="text-caption-c2 text-text-tertiary">지역 정보 확인 중</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="h-divider w-full bg-border-default" />

                <div className="flex items-center justify-between gap-12">
                  <button
                    className="inline-flex cursor-pointer items-center gap-4 rounded-sm text-caption-c1 text-text-secondary outline-none focus-visible:ring-2 focus-visible:ring-border-active focus-visible:ring-offset-2"
                    onClick={() => setDraft(emptyCourseFilters)}
                    type="button"
                  >
                    <Icon name="refresh" size={16} />
                    선택 초기화
                  </button>
                  <Button disabled={!canSubmit} onClick={submit} size="sm">
                    코스 보기
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface FilterGroupProps {
  children: ReactNode;
  label: string;
  hint: string;
}

function FilterGroup({ children, label, hint }: FilterGroupProps) {
  return (
    <div aria-label={label} className="flex flex-col gap-12 pb-12" role="group">
      <div className="flex items-center gap-8">
        <p className="text-caption-c1 text-text-tertiary">{label}</p>
        <p className="text-caption-c2 text-text-muted">{hint}</p>
      </div>
      <div className="flex flex-wrap gap-8">{children}</div>
    </div>
  );
}
