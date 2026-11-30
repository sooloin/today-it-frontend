import type { Region } from '@/shared/api';

/** 선택한 시/도와 시/군/구입니다. 시/군/구가 비면 시/도 전체입니다. */
export interface RegionSelection {
  regionId: string;
  districtIds: string[];
}

/** 시/도와 그 아래 시/군/구 목록입니다. */
export interface RegionOption {
  id: string;
  label: string;
  districts: readonly { id: string; label: string; parentId?: string; shortLabel?: string }[];
}

/** 시/군/구와 그 세부 지역 묶음입니다. */
export interface RegionDistrictGroup {
  district: RegionOption['districts'][number];
  children: readonly RegionOption['districts'][number][];
}

/** 화면별 추가 제한(전체 필터 개수 등)입니다. */
export type RegionSelectionGuard = (next: RegionSelection[]) => boolean;

/** 시/군/구 최대 선택 수입니다 (시/도 전체는 1개). */
export const MAX_REGION_DISTRICTS = 3;

const allowAll: RegionSelectionGuard = () => true;

/** 좁은 시/도 열에 쓰는 약칭입니다. */
const regionLabels: Record<string, string> = {
  '11': '서울',
  '12': '전남광주',
  '26': '부산',
  '27': '대구',
  '28': '인천',
  '30': '대전',
  '31': '울산',
  '36': '세종',
  '41': '경기',
  '43': '충북',
  '44': '충남',
  '47': '경북',
  '48': '경남',
  '50': '제주',
  '51': '강원',
  '52': '전북',
};

const regionOrder = [
  '11',
  '26',
  '27',
  '28',
  '30',
  '31',
  '36',
  '41',
  '51',
  '43',
  '44',
  '47',
  '48',
  '52',
  '12',
  '50',
];

/** 지역 API 응답을 필터용 지역 목록으로 변환합니다. */
export function toRegionOptions(regions: readonly Region[]): RegionOption[] {
  return regions
    .map((region) => ({
      id: region.sidoCode,
      label: regionLabels[region.sidoCode] ?? region.sidoName,
      districts: region.sigungus.flatMap((district) => [
        { id: district.sigunguCode, label: district.sigunguName },
        ...district.subRegions.map((sub) => ({
          id: sub.sigunguCode,
          label: `${district.sigunguName} ${sub.sigunguName}`,
          shortLabel: sub.sigunguName,
          parentId: district.sigunguCode,
        })),
      ]),
    }))
    .sort((a, b) => {
      const aIndex = regionOrder.indexOf(a.id);
      const bIndex = regionOrder.indexOf(b.id);
      return (
        (aIndex < 0 ? regionOrder.length : aIndex) - (bIndex < 0 ? regionOrder.length : bIndex)
      );
    });
}

/** 시/군/구를 세부 지역과 함께 묶습니다. */
export function getRegionDistrictGroups(region: RegionOption): RegionDistrictGroup[] {
  const groups = region.districts.map((district) => ({
    district,
    children: [] as RegionOption['districts'][number][],
  }));
  const byId = new Map(groups.map((group) => [group.district.id, group]));
  return groups.filter((group) => {
    const parentId = group.district.parentId;
    const parent = parentId ? byId.get(parentId) : undefined;
    if (!parent || parent === group) return true;
    parent.children.push(group.district);
    return false;
  });
}

/** 선택 개수입니다. 시/도 전체는 1개로 셉니다. */
export function getRegionSelectionCount(selections: readonly RegionSelection[]) {
  return selections.reduce((count, region) => count + (region.districtIds.length || 1), 0);
}

/** 시/도 하나의 선택으로 바꿉니다. 제한을 넘으면 그대로 둡니다. */
export function setRegionSelection(
  selections: RegionSelection[],
  regionId: string,
  districtIds: string[],
  isAllowed: RegionSelectionGuard = allowAll,
): RegionSelection[] {
  const next = [{ regionId, districtIds }];
  return districtIds.length > MAX_REGION_DISTRICTS || !isAllowed(next) ? selections : next;
}

/** 시/군/구 선택을 전환합니다. 바뀌지 않으면 같은 배열을 반환합니다. */
export function toggleRegionDistrict(
  selections: RegionSelection[],
  regionId: string,
  districtId: string,
  isAllowed: RegionSelectionGuard = allowAll,
): RegionSelection[] {
  const selected = selections[0];
  const sameRegion = selected?.regionId === regionId;
  const districtIds = sameRegion ? selected.districtIds : [];
  if (sameRegion && districtIds.includes(districtId)) {
    const remaining = districtIds.filter((id) => id !== districtId);
    return remaining.length ? [{ regionId, districtIds: remaining }] : [];
  }
  if (getRegionSelectionCount(selections) >= MAX_REGION_DISTRICTS) return selections;
  return setRegionSelection(selections, regionId, [...districtIds, districtId], isAllowed);
}

/** 세부 지역을 고려해 시/군/구 선택을 전환합니다. 세부 지역을 모두 고르면 시/군/구 하나로 합칩니다. */
export function toggleGroupedRegionDistrict(
  selections: RegionSelection[],
  regionId: string,
  districtId: string,
  region: RegionOption,
  isAllowed: RegionSelectionGuard = allowAll,
): RegionSelection[] {
  const group = getRegionDistrictGroups(region).find(
    (option) =>
      option.district.id === districtId || option.children.some((child) => child.id === districtId),
  );
  if (!group || group.children.length === 0)
    return toggleRegionDistrict(selections, regionId, districtId, isAllowed);
  const selected = selections[0];
  const sameRegion = selected?.regionId === regionId;
  const current = sameRegion ? selected.districtIds : [];
  const isParent = group.district.id === districtId;
  const siblings = group.children.map((child) => child.id);
  const withoutGroup = current.filter((id) => id !== group.district.id && !siblings.includes(id));
  let nextIds: string[];
  if (isParent) {
    nextIds = current.includes(districtId) ? withoutGroup : [...withoutGroup, districtId];
  } else if (current.includes(group.district.id)) {
    nextIds = [...withoutGroup, districtId];
  } else if (current.includes(districtId)) {
    nextIds = current.filter((id) => id !== districtId);
  } else {
    const nextChildren = [...current.filter((id) => siblings.includes(id)), districtId];
    nextIds =
      nextChildren.length === siblings.length
        ? [...withoutGroup, group.district.id]
        : [...current, districtId];
  }
  if (nextIds.length === 0) return [];
  if (!current.includes(districtId) && getRegionSelectionCount(selections) >= MAX_REGION_DISTRICTS)
    return selections;
  return setRegionSelection(selections, regionId, nextIds, isAllowed);
}

/** 시/도 전체 선택을 전환합니다. */
export function toggleWholeRegion(
  selections: RegionSelection[],
  regionId: string,
  isAllowed: RegionSelectionGuard = allowAll,
): RegionSelection[] {
  if (selections[0]?.regionId === regionId && selections[0].districtIds.length === 0) {
    return [];
  }
  if (getRegionSelectionCount(selections) >= MAX_REGION_DISTRICTS) return selections;
  return setRegionSelection(selections, regionId, [], isAllowed);
}

/** 지역 선택을 `region`, `district`(`시도:시군구`) 파라미터로 추가합니다. */
export function appendRegionSearchParams(
  params: URLSearchParams,
  selections: readonly RegionSelection[],
) {
  selections.forEach(({ regionId, districtIds }) => {
    params.append('region', regionId);
    districtIds.forEach((districtId) => params.append('district', `${regionId}:${districtId}`));
  });
}

/** URL 값을 유효한 지역 선택으로 정리합니다. 지역 목록이 없으면 형식만 검사합니다. */
export function normalizeRegionSelections(
  rawRegions: readonly string[],
  rawDistricts: readonly string[],
  regionOptions?: readonly RegionOption[],
  isAllowed: RegionSelectionGuard = allowAll,
): RegionSelection[] {
  let selections: RegionSelection[] = [];

  for (const regionId of new Set(rawRegions)) {
    const region = regionOptions?.find((option) => option.id === regionId);
    if (!/^\d{2}$/.test(regionId) || (regionOptions && !region)) continue;
    const validDistrictIds = [
      ...new Set(
        rawDistricts.map((id) =>
          id.startsWith(`${regionId}:`) ? id.slice(regionId.length + 1) : id,
        ),
      ),
    ].filter(
      (id) =>
        /^\d{3}$/.test(id) &&
        (!regionOptions || region?.districts.some((district) => district.id === id)),
    );
    selections = setRegionSelection(
      selections,
      regionId,
      validDistrictIds.slice(0, MAX_REGION_DISTRICTS),
      isAllowed,
    );
  }

  return selections;
}

/** 지역 선택을 API 파라미터로 변환합니다. 세부 지역 코드도 함께 보냅니다. */
export function toRegionApiParams(
  selections: readonly RegionSelection[],
  regions: readonly RegionOption[] = [],
) {
  return selections.map(({ regionId, districtIds }) => {
    if (districtIds.length === 0) return { sidoCode: regionId, sigunguCodes: [] };
    const region = regions.find((item) => item.id === regionId);
    const groups = region ? getRegionDistrictGroups(region) : [];
    const sigunguCodes = districtIds.flatMap((districtId) => {
      const group = groups.find(({ district }) => district.id === districtId);
      return group?.children.length
        ? [districtId, ...group.children.map((child) => child.id)]
        : [districtId];
    });
    return { sidoCode: regionId, sigunguCodes: [...new Set(sigunguCodes)] };
  });
}

/** 위치가 지역 선택에 포함되는지 확인합니다. 시/군/구를 고르면 세부 지역도 포함됩니다. */
export function matchesRegionSelections(
  location: { regionId?: string | null; districtId?: string | null },
  selections: readonly RegionSelection[],
  regionOptions: readonly RegionOption[] = [],
) {
  if (selections.length === 0) return true;
  const districtId = location.districtId ?? '';

  return selections.some((region) => {
    if (location.regionId !== region.regionId) return false;
    if (region.districtIds.length === 0 || region.districtIds.includes(districtId)) return true;
    const option = regionOptions.find((item) => item.id === region.regionId);
    if (!option) return false;
    return region.districtIds.some((id) =>
      getRegionDistrictGroups(option).some(
        (group) =>
          group.district.id === id && group.children.some((child) => child.id === districtId),
      ),
    );
  });
}

/** 시/도 표시 이름입니다. */
export function getRegionLabel(id: string | null, regionOptions: readonly RegionOption[]) {
  return regionOptions.find((region) => region.id === id)?.label ?? '';
}

/** 시/군/구 표시 이름입니다. */
export function getDistrictLabel(
  regionId: string | null,
  districtId: string,
  regionOptions: readonly RegionOption[],
) {
  return (
    regionOptions
      .find((region) => region.id === regionId)
      ?.districts.find((district) => district.id === districtId)?.label ?? ''
  );
}
