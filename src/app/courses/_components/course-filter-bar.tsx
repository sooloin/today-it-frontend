'use client';

import type { Ref } from 'react';

import { cn } from '@/shared/lib';
import { FilterTab } from '@/shared/ui';

export type CourseFilterTab = 'region' | 'concept' | 'duration';

const courseFilterTabs = [
  { tab: 'region', label: '지역' },
  { tab: 'concept', label: '콘셉트' },
  { tab: 'duration', label: '시간' },
] as const satisfies readonly { tab: CourseFilterTab; label: string }[];

export interface CourseFilterBarProps {
  /** 필터 팝업이 열려 있을 때 활성화된 탭 */
  activeTab?: CourseFilterTab | null;
  /** 탭별 선택 개수 */
  counts?: Partial<Record<CourseFilterTab, number>>;
  /** 탭 클릭 핸들러 */
  onTabClick?: (tab: CourseFilterTab) => void;
  /** 탭 버튼 ref (팝업을 닫은 뒤 포커스 복귀용) */
  tabRefs?: Partial<Record<CourseFilterTab, Ref<HTMLButtonElement>>>;
  className?: string;
}

/**
 * 코스 검색창 아래 또는 필터 팝업 위에 놓이는 지역·콘셉트·시간 필터 바입니다.
 *
 * 피그마 `Search/Course Filter Bar`를 따르며, 장소 PlaceFilterBar와 같은 테두리(ring-inset)와
 * 공용 FilterTab 높이를 씁니다. 탭 라벨 옆에 선택 개수를 표시합니다.
 */
export function CourseFilterBar({
  activeTab,
  counts,
  onTabClick,
  tabRefs,
  className,
}: CourseFilterBarProps) {
  return (
    <div
      aria-label="코스 필터"
      className={cn(
        'flex h-filter-tab-height w-full shrink-0 rounded-full bg-surface-default ring-1 ring-border-default ring-inset',
        className,
      )}
      data-slot="course-filter-bar"
      role="group"
    >
      {courseFilterTabs.map(({ tab, label }) => {
        const count = counts?.[tab] ?? 0;
        return (
          <FilterTab
            aria-label={`${label} 필터`}
            count={count > 0 ? count : undefined}
            filled={!activeTab && count > 0}
            key={tab}
            label={label}
            onPressedChange={() => onTabClick?.(tab)}
            pressed={activeTab === tab}
            ref={tabRefs?.[tab]}
          />
        );
      })}
    </div>
  );
}
