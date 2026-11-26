import {
  appendRegionSearchParams,
  getDistrictLabel,
  getRegionDistrictGroups,
  getRegionLabel,
  getRegionSelectionCount,
  matchesRegionSelections,
  MAX_REGION_DISTRICTS,
  normalizeRegionSelections,
  type RegionDistrictGroup,
  type RegionOption,
  type RegionSelection,
  type RegionSelectionGuard,
  setRegionSelection,
  toggleGroupedRegionDistrict,
  toggleRegionDistrict,
  toggleWholeRegion,
  toRegionApiParams,
  toRegionOptions,
} from '@/features/region-filter';
import type { PlaceCategory, PlacesParams } from '@/shared/api';

import type { PlaceSummary } from './place';

export type PlaceRegionSelection = RegionSelection;
export type { RegionOption };
export { getDistrictLabel, getRegionLabel };

export type PlaceSort = NonNullable<PlacesParams['sort']>;

export function normalizePlaceSort(value: string | string[] | undefined): PlaceSort {
  return value === 'LATEST' ? 'LATEST' : 'POPULAR';
}

export interface PlaceFilterState {
  regions: PlaceRegionSelection[];
  conceptIds: string[];
}

/** 2열 시/군/구 항목과 3열 세부 지역 하위 목록 묶음 */
export type PlaceDistrictGroup = RegionDistrictGroup;

/** 시/도의 구/군 목록을 2열 시/군/구와 3열 세부 지역 그룹으로 묶는다. */
export const getPlaceDistrictGroups = getRegionDistrictGroups;

export const MAX_PLACE_FILTERS = 12;
export const MAX_PLACE_DISTRICTS = MAX_REGION_DISTRICTS;

/** API 지역 응답 목록을 장소 필터에서 사용하는 시/도 및 구/군 목록으로 변환한다. */
export const toPlaceRegions = toRegionOptions;

export const placeConcepts = [
  { id: 'restaurant', label: '음식점', categoryTerms: ['음식점'], apiCategory: 'RESTAURANT' },
  { id: 'cafe', label: '카페·디저트', categoryTerms: ['카페'], apiCategory: 'CAFE_DESSERT' },
  {
    id: 'exhibition',
    label: '전시·박물관',
    categoryTerms: ['전시'],
    apiCategory: 'EXHIBITION_MUSEUM',
  },
  { id: 'performance', label: '공연', categoryTerms: ['공연'], apiCategory: 'PERFORMANCE' },
  { id: 'experience', label: '체험', categoryTerms: ['체험'], apiCategory: 'EXPERIENCE' },
  {
    id: 'leisure',
    label: '놀이·레저',
    categoryTerms: ['놀거리', '놀이', '레저'],
    apiCategory: 'PLAY_LEISURE',
  },
  { id: 'nature', label: '자연·산책', categoryTerms: ['자연', '산책'], apiCategory: 'NATURE_WALK' },
  { id: 'shopping', label: '쇼핑', categoryTerms: ['쇼핑'], apiCategory: 'SHOPPING' },
  {
    id: 'landmark',
    label: '명소·전망',
    categoryTerms: ['명소', '전망'],
    apiCategory: 'LANDMARK_VIEW',
  },
] as const;

/** 선택한 화면 필터를 장소 목록 API 파라미터로 변환한다. */
export function toPlaceApiParams(
  filters: PlaceFilterState,
  query = '',
  regions: readonly RegionOption[] = [],
) {
  const selectedCategories = placeConcepts.filter((concept) =>
    filters.conceptIds.includes(concept.id),
  );
  return {
    ...(filters.regions.length ? { regions: toRegionApiParams(filters.regions, regions) } : {}),
    ...(selectedCategories.length
      ? { categories: selectedCategories.map((concept) => concept.apiCategory as PlaceCategory) }
      : {}),
    query,
    ...(query.trim() ? { size: 100 } : {}),
  };
}

export const emptyPlaceFilters: PlaceFilterState = {
  regions: [],
  conceptIds: [],
};

/**
 * 시/도 전체 또는 선택한 구/군 수에 카테고리 수를 더한다.
 * @param filters 현재 장소 필터 상태
 * @returns 선택된 필터의 총 개수
 */
export function getPlaceFilterCount(filters: PlaceFilterState) {
  return getPlaceRegionFilterCount(filters) + filters.conceptIds.length;
}

/** 시/도 전체는 1개, 세부 지역은 선택한 구/군 개수로 합산한다. */
export function getPlaceRegionFilterCount(filters: PlaceFilterState) {
  return getRegionSelectionCount(filters.regions);
}

/** 지역 선택이 바뀌어도 장소 전체 필터 개수를 넘지 않는지 확인한다. */
export function getPlaceRegionGuard(filters: PlaceFilterState): RegionSelectionGuard {
  return (next) => getPlaceFilterCount({ ...filters, regions: next }) <= MAX_PLACE_FILTERS;
}

/** 지역 선택 결과가 그대로면 같은 필터 객체를, 바뀌면 새 필터 객체를 반환한다. */
function withRegions(filters: PlaceFilterState, regions: RegionSelection[]): PlaceFilterState {
  return regions === filters.regions ? filters : { ...filters, regions };
}

/**
 * 하나의 시/도와 최대 3개 구/군을 선택하며 이전 시/도의 선택은 교체한다.
 * 지역 및 전체 필터 개수를 초과하면 원래 상태를 반환한다.
 */
export function updatePlaceRegionSelection(
  filters: PlaceFilterState,
  regionId: string,
  districtIds: string[],
): PlaceFilterState {
  return withRegions(
    filters,
    setRegionSelection(filters.regions, regionId, districtIds, getPlaceRegionGuard(filters)),
  );
}

/**
 * 2열 부모 시/군/구와 3열 세부 지역 계층 관계를 반영하여 구/군 선택을 전환한다.
 * 부모 선택 시 기존 자식 선택을 대체하고, 모든 자식 선택 시 부모 1개로 합치며, 최대 3개 선택 상한을 검증한다.
 *
 * @param filters 현재 장소 필터 상태
 * @param regionId 대상 시/도 ID
 * @param districtId 선택 또는 해제할 구/군 ID
 * @param region 계층 정보를 포함한 시/도 옵션
 * @returns 갱신된 장소 필터 상태
 */
export function togglePlaceGroupedDistrictSelection(
  filters: PlaceFilterState,
  regionId: string,
  districtId: string,
  region: RegionOption,
): PlaceFilterState {
  return withRegions(
    filters,
    toggleGroupedRegionDistrict(
      filters.regions,
      regionId,
      districtId,
      region,
      getPlaceRegionGuard(filters),
    ),
  );
}

/**
 * 계층 구조가 없는 일반 구/군 선택을 전환한다.
 * 이미 선택된 항목은 제거하고, 미선택 항목은 최대 3개 선택 상한을 확인한 뒤 추가한다.
 *
 * @param filters 현재 장소 필터 상태
 * @param regionId 대상 시/도 ID
 * @param districtId 선택 또는 해제할 구/군 ID
 * @returns 갱신된 장소 필터 상태
 */
export function togglePlaceDistrictSelection(
  filters: PlaceFilterState,
  regionId: string,
  districtId: string,
): PlaceFilterState {
  return withRegions(
    filters,
    toggleRegionDistrict(filters.regions, regionId, districtId, getPlaceRegionGuard(filters)),
  );
}

/**
 * 시/도 전체 선택을 전환한다.
 * 이미 시/도 전체가 선택된 상태면 해제하고, 미선택 상태면 하위 구/군 선택을 비운 시/도 전체로 설정한다.
 *
 * @param filters 현재 장소 필터 상태
 * @param regionId 대상 시/도 ID
 * @returns 갱신된 장소 필터 상태
 */
export function togglePlaceRegionWhole(
  filters: PlaceFilterState,
  regionId: string,
): PlaceFilterState {
  return withRegions(
    filters,
    toggleWholeRegion(filters.regions, regionId, getPlaceRegionGuard(filters)),
  );
}

/**
 * 검색어와 필터 상태를 `/places` 경로의 검색 파라미터로 직렬화한다.
 * 검색어 앞뒤 공백을 제거하고, 시/도와 소속을 포함한 구/군 및 카테고리를 반복 파라미터로 추가한다.
 * @param query 검색어
 * @param filters 적용할 장소 필터 상태
 * @returns 필터와 검색어가 포함된 장소 목록 경로
 */
export function getPlaceSearchHref(
  query: string,
  filters: PlaceFilterState,
  sort: PlaceSort = 'POPULAR',
) {
  const params = new URLSearchParams();
  const normalizedQuery = query.trim();

  if (normalizedQuery) params.set('q', normalizedQuery);
  appendRegionSearchParams(params, filters.regions);
  filters.conceptIds.forEach((conceptId) => params.append('concept', conceptId));
  if (getPlaceFilterCount(filters) > 0) params.set('sort', sort);

  const queryString = params.toString();
  return queryString ? `/places?${queryString}` : '/places';
}

/**
 * URL 검색 파라미터를 유효하고 중복 없는 장소 필터 상태로 정규화한다.
 * 지역 목록을 받기 전에는 코드 형식만 검사해 URL 선택을 보존하고, 조회 후 실제 소속을 검증한다.
 * 알 수 없는 지역/구/군/카테고리를 제외하고 전체 필터 수를 최대 개수로 제한한다.
 * @param params URL 검색 파라미터
 * @param regionOptions 검증에 사용할 지역 옵션 목록
 * @returns 검증 및 정규화된 장소 필터 상태
 */
export function normalizePlaceFilters(
  params: Record<string, string | string[] | undefined>,
  regionOptions?: readonly RegionOption[],
): PlaceFilterState {
  const rawRegions = [params.region ?? []].flat();
  const rawDistricts = [params.district ?? []].flat();
  const rawConcepts = [params.concept ?? []].flat();
  const regions = normalizeRegionSelections(
    rawRegions,
    rawDistricts,
    regionOptions,
    getPlaceRegionGuard(emptyPlaceFilters),
  );

  return {
    regions,
    conceptIds: [
      ...new Set(rawConcepts.filter((id) => placeConcepts.some((concept) => concept.id === id))),
    ].slice(0, MAX_PLACE_FILTERS - getPlaceRegionFilterCount({ regions, conceptIds: [] })),
  };
}

/** URL에서 복원한 선택과 모달의 임시 선택을 같은 지역 목록으로 검증한다. */
export function validatePlaceFilters(filters: PlaceFilterState, regions?: readonly RegionOption[]) {
  return normalizePlaceFilters(
    {
      region: filters.regions.map((region) => region.regionId),
      district: filters.regions.flatMap((region) =>
        region.districtIds.map((id) => `${region.regionId}:${id}`),
      ),
      concept: filters.conceptIds,
    },
    regions,
  );
}

/**
 * 검색어와 선택 필터에 모두 맞는 장소만 입력 순서대로 반환한다.
 * 검색어, 지역, 카테고리 조건은 AND로 결합하고, 여러 지역과 여러 카테고리는 각각 OR로 비교한다.
 * @param places 검색할 장소 목록
 * @param query 장소명, 분류, 지역 등에서 찾을 검색어
 * @param filters 적용할 지역/구/군/카테고리 필터
 * @param regionOptions 부모/자식 계층 매칭을 위한 지역 옵션 목록
 * @returns 검색 및 필터 조건을 만족하는 장소 목록
 */
export function filterPlaces(
  places: readonly PlaceSummary[],
  query: string,
  filters: PlaceFilterState,
  regionOptions: readonly RegionOption[] = [],
) {
  const queryTerms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const selectedConcepts = placeConcepts.filter((concept) =>
    filters.conceptIds.includes(concept.id),
  );

  return places.filter((place) => {
    const searchableText = [place.name, place.category, place.neighborhood]
      .concat([
        getRegionLabel(place.regionId ?? null, regionOptions),
        getDistrictLabel(place.regionId ?? null, place.districtId ?? '', regionOptions),
      ])
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase();
    const matchesQuery = queryTerms.every((term) => searchableText.includes(term));
    const matchesRegion = matchesRegionSelections(place, filters.regions, regionOptions);
    const matchesConcept =
      selectedConcepts.length === 0 ||
      selectedConcepts.some((concept) =>
        concept.categoryTerms.some((term) => place.category.includes(term)),
      );

    return matchesQuery && matchesRegion && matchesConcept;
  });
}
