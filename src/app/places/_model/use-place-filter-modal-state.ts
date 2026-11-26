'use client';

import { useState } from 'react';

import type { RegionSelection } from '@/features/region-filter';

import {
  emptyPlaceFilters,
  getPlaceFilterCount,
  getPlaceRegionFilterCount,
  getPlaceRegionGuard,
  MAX_PLACE_FILTERS,
  type PlaceFilterState,
  type RegionOption,
  validatePlaceFilters,
} from './place-filters';

interface UsePlaceFilterModalStateOptions {
  initialFilters: PlaceFilterState;
  regions: readonly RegionOption[];
  regionsReady: boolean;
}

/**
 * 장소 필터 팝업의 임시 선택(지역·카테고리)을 관리합니다.
 * 지역 3열에서 보고 있는 위치는 공용 `RegionFilterColumns`가 관리합니다.
 */
export function usePlaceFilterModalState({
  initialFilters,
  regions,
  regionsReady,
}: UsePlaceFilterModalStateOptions) {
  const [draft, setDraft] = useState<PlaceFilterState | null>(null);
  const draftFilters = validatePlaceFilters(
    draft ?? initialFilters,
    regionsReady ? regions : undefined,
  );
  const selectedCount = getPlaceFilterCount(draftFilters);

  function setDraftFilters(next: PlaceFilterState) {
    setDraft(next);
  }

  /** 지역 3열에서 바뀐 지역 선택을 임시 필터에 반영한다. */
  function setRegionSelections(next: RegionSelection[]) {
    setDraft({ ...draftFilters, regions: next });
  }

  /**
   * 최대 필터 선택 개수를 지키며 카테고리 선택을 전환한다.
   * @param conceptId 전환할 카테고리 ID
   */
  function toggleConcept(conceptId: string) {
    const isSelected = draftFilters.conceptIds.includes(conceptId);
    if (!isSelected && selectedCount >= MAX_PLACE_FILTERS) return;

    setDraftFilters({
      ...draftFilters,
      conceptIds: isSelected
        ? draftFilters.conceptIds.filter((id) => id !== conceptId)
        : [...draftFilters.conceptIds, conceptId],
    });
  }

  /** 모든 임시 필터를 초기화한다. */
  function resetFilters() {
    setDraftFilters(emptyPlaceFilters);
  }

  function clearConcepts() {
    setDraftFilters({ ...draftFilters, conceptIds: [] });
  }

  return {
    draftFilters,
    selectedCount,
    regionFilterCount: getPlaceRegionFilterCount(draftFilters),
    regionGuard: getPlaceRegionGuard(draftFilters),
    setDraftFilters,
    setRegionSelections,
    toggleConcept,
    clearConcepts,
    resetFilters,
  };
}
