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
  /** 팝업이 열려 있을 때 활성 탭입니다. */
  activeTab?: CourseFilterTab | null;
  counts?: Partial<Record<CourseFilterTab, number>>;
  onTabClick?: (tab: CourseFilterTab) => void;
  /** 팝업을 닫은 뒤 포커스를 돌려줄 탭 ref입니다. */
  tabRefs?: Partial<Record<CourseFilterTab, Ref<HTMLButtonElement>>>;
  className?: string;
}

/** 코스 지역·콘셉트·시간 필터 바입니다. 탭 옆에 선택 개수를 보여 줍니다. */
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
