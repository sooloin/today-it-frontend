import {
  appendRegionSearchParams,
  getDistrictLabel,
  getRegionLabel,
  getRegionSelectionCount,
  normalizeRegionSelections,
  type RegionOption,
  type RegionSelection,
  type RegionSelectionGuard,
  toRegionApiParams,
} from '@/features/region-filter';
import type { CourseDuration, CourseListParams } from '@/shared/api';

import type { CourseSummary } from './course';

/** 콘셉트 옵션입니다 (피그마 순서). */
export const courseConcepts = [
  { id: 'quiet', label: '조용함' },
  { id: 'romantic', label: '로맨틱' },
  { id: 'cozy', label: '아늑함' },
  { id: 'lively', label: '활기참' },
  { id: 'emotional', label: '감성적' },
  { id: 'unique', label: '이색적' },
] as const;

/** 소요 시간 옵션입니다. `전체`는 `null`입니다. `apiValue`는 코스 목록 API의 `duration` 값입니다. */
export const courseDurations = [
  { id: 'UNDER_2H', label: '2시간 이하', apiValue: 'UNDER_2_HOURS' },
  { id: 'BETWEEN_2H_4H', label: '2~4시간', apiValue: 'TWO_TO_FOUR_HOURS' },
  { id: 'OVER_4H', label: '4시간 초과', apiValue: 'OVER_4_HOURS' },
] as const satisfies readonly { id: string; label: string; apiValue: CourseDuration }[];

export type CourseConceptId = (typeof courseConcepts)[number]['id'];
export type CourseDurationId = (typeof courseDurations)[number]['id'];

export interface CourseFilterState {
  regions: RegionSelection[];
  conceptIds: CourseConceptId[];
  durationId: CourseDurationId | null;
}

/** 결과 정렬입니다 (장소와 같은 옵션). */
export type CourseSort = 'POPULAR' | 'LATEST';

export const courseSortOptions = [
  { label: '인기순', value: 'POPULAR' },
  { label: '최신 등록순', value: 'LATEST' },
] as const satisfies readonly { label: string; value: CourseSort }[];

/** 선택한 필터 최대 개수입니다. */
export const MAX_COURSE_FILTERS = 6;
/** 콘셉트 최대 선택 수입니다. */
export const MAX_COURSE_CONCEPTS = 2;

export const emptyCourseFilters: CourseFilterState = {
  regions: [],
  conceptIds: [],
  durationId: null,
};

/** 선택한 필터 개수입니다 (시/도 전체 1개, 시간 1개). */
export function getCourseFilterCount(filters: CourseFilterState) {
  return (
    getRegionSelectionCount(filters.regions) +
    filters.conceptIds.length +
    (filters.durationId ? 1 : 0)
  );
}

/** 지역 필터 개수입니다. */
export function getCourseRegionCount(filters: CourseFilterState) {
  return getRegionSelectionCount(filters.regions);
}

/** 지역을 바꿔도 전체 필터 개수를 넘지 않는지 확인합니다. */
export function getCourseRegionGuard(filters: CourseFilterState): RegionSelectionGuard {
  return (next) => getCourseFilterCount({ ...filters, regions: next }) <= MAX_COURSE_FILTERS;
}

/** 콘셉트 선택을 전환합니다. 제한을 넘으면 그대로 둡니다. */
export function toggleCourseConcept(
  filters: CourseFilterState,
  conceptId: CourseConceptId,
): CourseFilterState {
  if (filters.conceptIds.includes(conceptId)) {
    return { ...filters, conceptIds: filters.conceptIds.filter((id) => id !== conceptId) };
  }
  if (
    filters.conceptIds.length >= MAX_COURSE_CONCEPTS ||
    getCourseFilterCount(filters) >= MAX_COURSE_FILTERS
  ) {
    return filters;
  }
  return { ...filters, conceptIds: [...filters.conceptIds, conceptId] };
}

/** 소요 시간을 하나만 고릅니다. `null`은 전체입니다. */
export function setCourseDuration(
  filters: CourseFilterState,
  durationId: CourseDurationId | null,
): CourseFilterState {
  if (filters.durationId === durationId) return filters;
  const next = { ...filters, durationId };
  return getCourseFilterCount(next) > MAX_COURSE_FILTERS ? filters : next;
}

/** 알 수 없는 정렬 값은 인기순으로 봅니다. */
export function normalizeCourseSort(value: string | string[] | undefined): CourseSort {
  return value === 'LATEST' ? 'LATEST' : 'POPULAR';
}

export function normalizeCourseQuery(value: string | string[] | undefined) {
  return typeof value === 'string' ? value.trim() : '';
}

function isCourseConceptId(value: string): value is CourseConceptId {
  return courseConcepts.some((concept) => concept.id === value);
}

function isCourseDurationId(value: string): value is CourseDurationId {
  return courseDurations.some((duration) => duration.id === value);
}

/** URL 파라미터를 유효한 코스 필터로 정리합니다. 지역 목록이 없으면 형식만 검사합니다. */
export function normalizeCourseFilters(
  params: Record<string, string | string[] | undefined>,
  regionOptions?: readonly RegionOption[],
): CourseFilterState {
  const regions = normalizeRegionSelections(
    [params.region ?? []].flat(),
    [params.district ?? []].flat(),
    regionOptions,
  );
  const conceptIds = [...new Set([params.concept ?? []].flat().filter(isCourseConceptId))].slice(
    0,
    MAX_COURSE_CONCEPTS,
  );
  const durationId = [params.duration ?? []].flat().find(isCourseDurationId) ?? null;

  return { regions, conceptIds, durationId };
}

/** 화면에서 고친 필터를 URL과 같은 규칙으로 검증합니다. */
export function validateCourseFilters(
  filters: CourseFilterState,
  regionOptions?: readonly RegionOption[],
) {
  const params = new URLSearchParams();
  appendRegionSearchParams(params, filters.regions);
  return normalizeCourseFilters(
    {
      region: params.getAll('region'),
      district: params.getAll('district'),
      concept: filters.conceptIds,
      duration: filters.durationId ?? undefined,
    },
    regionOptions,
  );
}

/** 검색 조건을 `/courses` URL로 만듭니다. 조건이 없으면 코스 홈입니다. */
export function getCourseSearchHref(
  query: string,
  filters: CourseFilterState,
  sort: CourseSort = 'POPULAR',
) {
  const params = new URLSearchParams();
  const normalizedQuery = query.trim();

  if (normalizedQuery) params.set('q', normalizedQuery);
  appendRegionSearchParams(params, filters.regions);
  filters.conceptIds.forEach((conceptId) => params.append('concept', conceptId));
  if (filters.durationId) params.set('duration', filters.durationId);
  if (params.toString() && sort !== 'POPULAR') params.set('sort', sort);

  const queryString = params.toString();
  return queryString ? `/courses?${queryString}` : '/courses';
}

export interface CourseFilterChip {
  key: string;
  label: string;
  /** 칩을 지운 뒤의 필터입니다. */
  next: CourseFilterState;
}

/** 선택한 필터 칩 목록입니다 (지역 → 콘셉트 → 시간). 시/도 전체는 "경기 전체"로 표시합니다. */
export function getCourseFilterChips(
  filters: CourseFilterState,
  regionOptions: readonly RegionOption[],
): CourseFilterChip[] {
  const regionChips = filters.regions.flatMap(({ regionId, districtIds }) => {
    if (districtIds.length === 0) {
      const label = getRegionLabel(regionId, regionOptions);
      return label
        ? [
            {
              key: `region:${regionId}`,
              label: `${label} 전체`,
              next: {
                ...filters,
                regions: filters.regions.filter((entry) => entry.regionId !== regionId),
              },
            },
          ]
        : [];
    }
    return districtIds.flatMap((districtId) => {
      const label = getDistrictLabel(regionId, districtId, regionOptions);
      if (!label) return [];
      const remaining = districtIds.filter((id) => id !== districtId);
      return [
        {
          key: `district:${regionId}:${districtId}`,
          label,
          next: {
            ...filters,
            regions: remaining.length ? [{ regionId, districtIds: remaining }] : [],
          },
        },
      ];
    });
  });
  const conceptChips = filters.conceptIds.flatMap((conceptId) => {
    const concept = courseConcepts.find((option) => option.id === conceptId);
    return concept
      ? [
          {
            key: `concept:${conceptId}`,
            label: concept.label,
            next: { ...filters, conceptIds: filters.conceptIds.filter((id) => id !== conceptId) },
          },
        ]
      : [];
  });
  const duration = courseDurations.find((option) => option.id === filters.durationId);
  const durationChips = duration
    ? [
        {
          key: `duration:${duration.id}`,
          label: duration.label,
          next: { ...filters, durationId: null },
        },
      ]
    : [];

  return [...regionChips, ...conceptChips, ...durationChips];
}

function getQueryTerms(query: string) {
  return query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
}

/** 제목·지역·콘셉트에 검색어의 모든 단어가 있는지 확인합니다. */
export function matchesCourseQuery(
  course: Pick<CourseSummary, 'title' | 'region' | 'concepts'>,
  query: string,
) {
  const searchableText = [course.title, course.region, ...course.concepts]
    .join(' ')
    .toLocaleLowerCase();
  return getQueryTerms(query).every((term) => searchableText.includes(term));
}

/**
 * 화면 필터와 정렬을 코스 목록 API 조건으로 바꿉니다.
 *
 * 지역은 시/군/구를 고르면 하위 구 코드까지 함께 보내고(서버가 자동으로 넣지 않음),
 * 콘셉트는 표시 이름을 그대로 API 콘셉트 이름으로 씁니다. 서버 기본 정렬은 최신순이라 정렬은 항상 보냅니다.
 * @param filters 검증한 코스 필터
 * @param sort 결과 정렬
 * @param regions 하위 구를 찾을 지역 목록
 */
export function toCourseApiParams(
  filters: CourseFilterState,
  sort: CourseSort,
  regions: readonly RegionOption[] = [],
): CourseListParams {
  const themes = courseConcepts
    .filter((concept) => filters.conceptIds.includes(concept.id))
    .map((concept) => concept.label)
    .slice(0, MAX_COURSE_CONCEPTS);
  const duration = courseDurations.find((option) => option.id === filters.durationId);

  return {
    sort,
    ...(filters.regions.length ? { regions: toRegionApiParams(filters.regions, regions) } : {}),
    ...(themes.length ? { themes } : {}),
    ...(duration ? { duration: duration.apiValue } : {}),
  };
}

/**
 * 검색어에 맞는 코스만 남깁니다. 코스 검색 API가 없어 받아 온 목록에서 거르며, 순서는 그대로 둡니다.
 * @param courses 정렬된 코스 목록
 * @param query 검색어. 비어 있으면 목록을 그대로 반환합니다.
 */
export function filterCoursesByQuery<
  T extends Pick<CourseSummary, 'title' | 'region' | 'concepts'>,
>(courses: readonly T[], query: string): T[] {
  if (getQueryTerms(query).length === 0) return [...courses];
  return courses.filter((course) => matchesCourseQuery(course, query));
}

/** 자동완성 최대 개수입니다. */
export const MAX_COURSE_SUGGESTIONS = 5;

/**
 * 검색어 자동완성 코스입니다. 인기순으로 받은 목록의 앞에서부터 고릅니다.
 * @param courses 인기순 코스 목록
 * @param query 검색어
 */
export function getCourseSuggestions(courses: readonly CourseSummary[], query: string) {
  if (getQueryTerms(query).length === 0) return [];
  return filterCoursesByQuery(courses, query).slice(0, MAX_COURSE_SUGGESTIONS);
}
