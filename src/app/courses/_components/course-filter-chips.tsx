import type { RegionOption } from '@/features/region-filter';
import { ChipRemovable } from '@/shared/ui';

import { type CourseFilterState, getCourseFilterChips } from '../_model/course-filters';

interface CourseFilterChipsProps {
  filters: CourseFilterState;
  regions: readonly RegionOption[];
  onChange: (filters: CourseFilterState) => void;
}

/** 선택한 코스 필터 칩입니다. */
export function CourseFilterChips({ filters, regions, onChange }: CourseFilterChipsProps) {
  return (
    <>
      {getCourseFilterChips(filters, regions).map((chip) => (
        <ChipRemovable key={chip.key} label={chip.label} onRemove={() => onChange(chip.next)} />
      ))}
    </>
  );
}
