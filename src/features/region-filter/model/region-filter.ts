import type { Region } from '@/shared/api';

/** 선택한 시/도와 그 안에서 고른 시/군/구 목록입니다. 시/군/구가 비어 있으면 시/도 전체입니다. */
export interface RegionSelection {
  regionId: string;
  districtIds: string[];
}

/** 시/도 식별자와 표시 이름 및 평면 시/군/구 목록 */
export interface RegionOption {
  id: string;
  label: string;
  districts: readonly { id: string; label: string; parentId?: string; shortLabel?: string }[];
}

/** 2열 시/군/구 항목과 3열 세부 지역 하위 목록 묶음 */
export interface RegionDistrictGroup {
  district: RegionOption['districts'][number];
  children: readonly RegionOption['districts'][number][];
}

/**
 * 다음 지역 선택을 받아들여도 되는지 판단합니다.
 * 지역 수 외에 화면별 전체 필터 개수 제한을 함께 검사할 때 넘깁니다.
 */
export type RegionSelectionGuard = (next: RegionSelection[]) => boolean;

/** 한 번에 고를 수 있는 시/군/구 최대 개수입니다. 시/도 전체는 1개로 셉니다. */
export const MAX_REGION_DISTRICTS = 3;

const allowAll: RegionSelectionGuard = () => true;

/** 서버 이름은 유지하고 좁은 시/도 열에만 적용하는 약칭 매핑 */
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

/**
 * API 지역 응답 목록을 지역 필터에서 사용하는 시/도 및 평면 시/군/구 목록 구조로 변환한다.
 * 하위 `subRegions`는 부모 이름을 접두어로 붙인 전체 이름(`label`), 짧은 이름(`shortLabel`), `parentId`를 갖는 평면 항목으로 펼치고 정해진 시/도 순서로 정렬한다.
 *
 * @param regions 백엔드 지역 API 응답 목록
 * @returns 필터 선택용으로 변환 및 정렬된 지역 옵션 목록
 */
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

/**
 * 시/도의 시/군/구 목록을 `parentId` 기준으로 2열 시/군/구와 3열 세부 지역 그룹으로 묶는다.
 * 부모가 없는 항목은 단독 그룹으로 유지하고, 자식 항목은 부모의 `children` 배열로 분류한다.
 *
 * @param region 시/군/구 목록이 포함된 시/도 옵션
 * @returns 2열 시/군/구 및 3열 세부 지역 계층 그룹 목록
 */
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

/** 시/도 전체는 1개, 시/군/구는 선택한 개수로 합산한다. */
export function getRegionSelectionCount(selections: readonly RegionSelection[]) {
  return selections.reduce((count, region) => count + (region.districtIds.length || 1), 0);
}

/**
 * 하나의 시/도와 최대 3개 시/군/구를 선택하며 이전 시/도의 선택은 교체한다.
 * 시/군/구 개수를 넘거나 `isAllowed`가 거부하면 원래 선택을 그대로 반환한다.
 *
 * @param selections 현재 지역 선택
 * @param regionId 선택할 시/도 ID
 * @param districtIds 선택할 시/군/구 ID 목록 (비우면 시/도 전체)
 * @param isAllowed 화면별 추가 제한
 */
export function setRegionSelection(
  selections: RegionSelection[],
  regionId: string,
  districtIds: string[],
  isAllowed: RegionSelectionGuard = allowAll,
): RegionSelection[] {
  const next = [{ regionId, districtIds }];
  return districtIds.length > MAX_REGION_DISTRICTS || !isAllowed(next) ? selections : next;
}

/**
 * 계층 구조가 없는 일반 시/군/구 선택을 전환한다.
 * 이미 선택된 항목은 제거하고, 미선택 항목은 최대 3개 선택 상한을 확인한 뒤 추가한다.
 *
 * @param selections 현재 지역 선택
 * @param regionId 대상 시/도 ID
 * @param districtId 선택 또는 해제할 시/군/구 ID
 * @param isAllowed 화면별 추가 제한
 * @returns 갱신된 지역 선택 (바뀌지 않으면 같은 배열)
 */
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

/**
 * 2열 부모 시/군/구와 3열 세부 지역 계층 관계를 반영하여 시/군/구 선택을 전환한다.
 * 부모 선택 시 기존 자식 선택을 대체하고, 모든 자식 선택 시 부모 1개로 합치며, 최대 3개 선택 상한을 검증한다.
 *
 * @param selections 현재 지역 선택
 * @param regionId 대상 시/도 ID
 * @param districtId 선택 또는 해제할 시/군/구 ID
 * @param region 계층 정보를 포함한 시/도 옵션
 * @param isAllowed 화면별 추가 제한
 * @returns 갱신된 지역 선택 (바뀌지 않으면 같은 배열)
 */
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

/**
 * 시/도 전체 선택을 전환한다.
 * 이미 시/도 전체가 선택된 상태면 해제하고, 미선택 상태면 하위 시/군/구 선택을 비운 시/도 전체로 설정한다.
 *
 * @param selections 현재 지역 선택
 * @param regionId 대상 시/도 ID
 * @param isAllowed 화면별 추가 제한
 * @returns 갱신된 지역 선택 (바뀌지 않으면 같은 배열)
 */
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

/**
 * 지역 선택을 URL 검색 파라미터에 추가한다. 시/군/구는 소속을 알 수 있게 `시도:시군구`로 쓴다.
 * @param params 값을 추가할 검색 파라미터
 * @param selections 지역 선택
 */
export function appendRegionSearchParams(
  params: URLSearchParams,
  selections: readonly RegionSelection[],
) {
  selections.forEach(({ regionId, districtIds }) => {
    params.append('region', regionId);
    districtIds.forEach((districtId) => params.append('district', `${regionId}:${districtId}`));
  });
}

/**
 * URL의 `region`·`district` 값을 유효한 지역 선택으로 정규화한다.
 * 지역 목록을 받기 전에는 코드 형식만 검사해 URL 선택을 보존하고, 조회 후 실제 소속을 검증한다.
 * 여러 시/도가 오면 마지막으로 유효한 시/도 하나만 남는다.
 *
 * @param rawRegions URL의 `region` 값
 * @param rawDistricts URL의 `district` 값
 * @param regionOptions 검증에 사용할 지역 옵션 목록
 * @param isAllowed 화면별 추가 제한
 */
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

/**
 * 지역 선택을 지역 API 파라미터(`sidoCode`, `sigunguCodes`)로 변환한다.
 * 세부 지역이 있는 시/군/구를 고르면 하위 세부 지역 코드도 함께 보낸다.
 */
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

/**
 * 시/도·시/군/구 위치가 지역 선택에 포함되는지 확인한다.
 * 선택이 없으면 모든 위치가 포함되고, 부모 시/군/구를 고르면 하위 세부 지역도 포함된다.
 *
 * @param location 비교할 위치
 * @param selections 지역 선택
 * @param regionOptions 부모/자식 계층 매칭을 위한 지역 옵션 목록
 */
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

/**
 * 지역 ID에 해당하는 표시 이름을 반환한다.
 * @param id 조회할 지역 ID (`null`인 경우 빈 문자열 반환)
 * @param regionOptions 지역 옵션 목록
 * @returns 지역 표시 이름 또는 빈 문자열
 */
export function getRegionLabel(id: string | null, regionOptions: readonly RegionOption[]) {
  return regionOptions.find((region) => region.id === id)?.label ?? '';
}

/**
 * 시/도와 시/군/구 ID에 해당하는 시/군/구 표시 이름을 반환한다.
 * @param regionId 시/군/구가 속한 시/도 ID
 * @param districtId 조회할 시/군/구 ID
 * @param regionOptions 지역 옵션 목록
 * @returns 시/군/구 표시 이름 또는 빈 문자열
 */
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
