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
  /** 화면별 전체 필터 개수 제한 */
  isAllowed?: RegionSelectionGuard;
}

/**
 * 시/도 · 시/군/구 · 세부 지역 3열 선택 화면의 보고 있는 열과 선택 전환을 관리합니다.
 * 선택 값 자체는 부모가 가지고, 이 훅은 어떤 시/도와 시/군/구를 펼쳐 보고 있는지만 기억합니다.
 */
export function useRegionFilterColumns({
  selections,
  regions,
  onChange,
  isAllowed,
}: UseRegionFilterColumnsOptions) {
  const regionSelection = selections[0];
  // 피그마 "선택 전": 고른 시/도가 없으면 아무 시/도도 펼치지 않고 2열에 안내 문구를 보인다.
  const [viewRegionId, setViewRegionId] = useState<string | null>(
    regionSelection?.regionId ?? null,
  );
  const activeRegionId = regions.some((region) => region.id === viewRegionId) ? viewRegionId : null;
  const selectedRegion = regions.find((region) => region.id === activeRegionId);
  const districtGroups = selectedRegion ? getRegionDistrictGroups(selectedRegion) : [];
  const [viewDistrictId, setViewDistrictId] = useState<string | null>(null);
  const selectionKey = JSON.stringify(selections);
  const [prevSelection, setPrevSelection] = useState({ key: selectionKey, selections });

  /** 직접 펼친 시/군/구가 없으면 선택한 세부 지역이 속한 시/군/구를 펼쳐 보여 준다. */
  function getActiveDistrictId(current: readonly RegionSelection[]) {
    if (districtGroups.some((group) => group.district.id === viewDistrictId)) return viewDistrictId;
    const ids = current[0]?.regionId === activeRegionId ? current[0].districtIds : [];
    return (
      districtGroups.find((group) => group.children.some((child) => ids.includes(child.id)))
        ?.district.id ?? null
    );
  }

  // 선택이 바뀌면(이 열 또는 바깥의 선택 칩에서) 바뀌기 전에 보던 시/군/구를 고정해 3열이 다른 곳으로 튀지 않게 한다.
  // 부모가 렌더링마다 새 배열을 만들 수 있어 값으로 비교한다.
  if (prevSelection.key !== selectionKey) {
    setPrevSelection({ key: selectionKey, selections });
    setViewDistrictId(getActiveDistrictId(prevSelection.selections));
  }

  const districtIds =
    regionSelection?.regionId === activeRegionId ? regionSelection.districtIds : [];
  const activeDistrictId = getActiveDistrictId(selections);
  const activeDistrict = districtGroups.find((group) => group.district.id === activeDistrictId);
  const regionCount = getRegionSelectionCount(selections);

  /** 선택 규칙이 거부해 그대로 돌아온 값은 부모에 알리지 않는다. */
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
