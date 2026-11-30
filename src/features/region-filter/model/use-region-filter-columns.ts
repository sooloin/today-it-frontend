'use client';

import { useState } from 'react';

import {
  getRegionDistrictGroups,
  getRegionSelectionCount,
  MAX_REGION_DISTRICTS,
  type RegionOption,
  type RegionSelection,
  type RegionSelectionGuard,
  toggleGroupedRegionDistrict,
  toggleWholeRegion,
} from './region-filter';

interface UseRegionFilterColumnsOptions {
  selections: RegionSelection[];
  regions: readonly RegionOption[];
  onChange: (next: RegionSelection[]) => void;
  isAllowed?: RegionSelectionGuard;
}

/** 지역 3열에서 지금 펼쳐 보고 있는 시/도·시/군/구를 관리합니다. 선택 값은 부모가 가집니다. */
export function useRegionFilterColumns({
  selections,
  regions,
  onChange,
  isAllowed,
}: UseRegionFilterColumnsOptions) {
  const regionSelection = selections[0];
  // 선택한 시/도가 없으면 아무것도 펼치지 않습니다(피그마 '선택 전').
  const [viewRegionId, setViewRegionId] = useState<string | null>(
    regionSelection?.regionId ?? null,
  );
  const activeRegionId = regions.some((region) => region.id === viewRegionId) ? viewRegionId : null;
  const selectedRegion = regions.find((region) => region.id === activeRegionId);
  const districtGroups = selectedRegion ? getRegionDistrictGroups(selectedRegion) : [];
  const [viewDistrictId, setViewDistrictId] = useState<string | null>(null);
  const selectionKey = JSON.stringify(selections);
  const [prevSelection, setPrevSelection] = useState({ key: selectionKey, selections });

  /** 직접 펼친 시/군/구가 없으면 선택한 세부 지역의 시/군/구를 펼칩니다. */
  function getActiveDistrictId(current: readonly RegionSelection[]) {
    if (districtGroups.some((group) => group.district.id === viewDistrictId)) return viewDistrictId;
    const ids = current[0]?.regionId === activeRegionId ? current[0].districtIds : [];
    return (
      districtGroups.find((group) => group.children.some((child) => ids.includes(child.id)))
        ?.district.id ?? null
    );
  }

  // 선택이 바뀌어도 3열이 튀지 않게 보던 시/군/구를 고정합니다. 새 배열이 와도 값으로 비교합니다.
  if (prevSelection.key !== selectionKey) {
    setPrevSelection({ key: selectionKey, selections });
    setViewDistrictId(getActiveDistrictId(prevSelection.selections));
  }

  const districtIds =
    regionSelection?.regionId === activeRegionId ? regionSelection.districtIds : [];
  const activeDistrictId = getActiveDistrictId(selections);
  const activeDistrict = districtGroups.find((group) => group.district.id === activeDistrictId);
  const regionCount = getRegionSelectionCount(selections);

  function change(next: RegionSelection[]) {
    if (next !== selections) onChange(next);
  }

  function selectRegion(regionId: string) {
    setViewRegionId(regionId);
    setViewDistrictId(null);
  }

  function toggleDistrict(districtId: string) {
    if (!activeRegionId || !selectedRegion) return;
    change(
      toggleGroupedRegionDistrict(
        selections,
        activeRegionId,
        districtId,
        selectedRegion,
        isAllowed,
      ),
    );
  }

  function toggleWhole() {
    if (!activeRegionId) return;
    change(toggleWholeRegion(selections, activeRegionId, isAllowed));
  }

  const isWholeRegionSelected =
    regionSelection?.regionId === activeRegionId && districtIds.length === 0;
  const isWholeRegionDisabled =
    Boolean(selectedRegion) &&
    !isWholeRegionSelected &&
    (regionCount >= MAX_REGION_DISTRICTS ||
      toggleWholeRegion(selections, activeRegionId!, isAllowed) === selections);

  function isDistrictDisabled(districtId: string) {
    return (
      !districtIds.includes(districtId) &&
      toggleGroupedRegionDistrict(
        selections,
        activeRegionId!,
        districtId,
        selectedRegion!,
        isAllowed,
      ) === selections
    );
  }

  return {
    activeRegionId,
    selectedRegion,
    districtIds,
    districtGroups,
    activeDistrictId,
    activeDistrict,
    isWholeRegionSelected,
    isWholeRegionDisabled,
    isDistrictDisabled,
    selectRegion,
    selectDistrict: setViewDistrictId,
    toggleWhole,
    toggleDistrict,
  };
}
