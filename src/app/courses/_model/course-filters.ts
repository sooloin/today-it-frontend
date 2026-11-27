import {
  appendRegionSearchParams,
  getDistrictLabel,
  getRegionLabel,
  getRegionSelectionCount,
  matchesRegionSelections,
  normalizeRegionSelections,
  type RegionOption,
  type RegionSelection,
  type RegionSelectionGuard,
} from '@/features/region-filter';

import type { CourseSummary } from './course';

/** 코스 콘셉트 옵션입니다. 피그마 콘셉트 선택 패널 순서를 따릅니다. */
export const courseConcepts = [
  { id: 'quiet', label: '조용함' },
  { id: 'romantic', label: '로맨틱' },
  { id: 'cozy', label: '아늑함' },
  { id: 'lively', label: '활기참' },
  { id: 'emotional', label: '감성적' },
  { id: 'unique', label: '이색적' },
] as const;

/** 코스 소요 시간 옵션입니다. `전체`는 선택하지 않은 상태(`null`)입니다. */
export const courseDurations = [
  { id: 'UNDER_2H', label: '2시간 이하', minExclusive: 0, maxInclusive: 120 },
  { id: 'BETWEEN_2H_4H', label: '2~4시간', minExclusive: 120, maxInclusive: 240 },
  { id: 'OVER_4H', label: '4시간 초과', minExclusive: 240, maxInclusive: Infinity },
] as const;

export type CourseConceptId = (typeof courseConcepts)[number]['id'];
export type CourseDurationId = (typeof courseDurations)[number]['id'];

export interface CourseFilterState {
  regions: RegionSelection[];
  conceptIds: CourseConceptId[];
  durationId: CourseDurationId | null;
}

/** 결과 정렬 기준입니다. 장소 결과와 같은 옵션을 씁니다. */
export type CourseSort = 'POPULAR' | 'LATEST';

export const courseSortOptions = [
  { label: '인기순', value: 'POPULAR' },
  { label: '최신 등록순', value: 'LATEST' },
] as const satisfies readonly { label: string; value: CourseSort }[];

/** 선택한 필터 최대 개수입니다. 피그마 "선택한 필터 n / 6"을 따릅니다. */
export const MAX_COURSE_FILTERS = 6;
/** 콘셉트 최대 선택 개수입니다. */
export const MAX_COURSE_CONCEPTS = 2;

export const emptyCourseFilters: CourseFilterState = {
  regions: [],
  conceptIds: [],
  durationId: null,
};

/**
 * 선택한 필터 개수를 셉니다. 시/도 전체는 1개, 시/군/구는 고른 개수, 콘셉트는 고른 개수, 시간은 1개입니다.
 * @param filters 코스 필터 상태
 */
export function getCourseFilterCount(filters: CourseFilterState) {
  return (
    getRegionSelectionCount(filters.regions) +
    filters.conceptIds.length +
    (filters.durationId ? 1 : 0)
  );
}

/** 지역 필터 개수입니다. 시/도 전체는 1개, 시/군/구는 고른 개수입니다. */
export function getCourseRegionCount(filters: CourseFilterState) {
  return getRegionSelectionCount(filters.regions);
}

/** 지역 선택이 바뀌어도 전체 필터 개수를 넘지 않는지 확인합니다. */
export function getCourseRegionGuard(filters: CourseFilterState): RegionSelectionGuard {
  return (next) => getCourseFilterCount({ ...filters, regions: next }) <= MAX_COURSE_FILTERS;
}

/**
 * 콘셉트 선택을 전환합니다. 최대 2개, 전체 6개를 넘으면 원래 필터를 그대로 반환합니다.
 * @param filters 현재 코스 필터
 * @param conceptId 전환할 콘셉트 ID
 */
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

/**
 * 소요 시간을 하나만 선택합니다. `null`이면 전체(선택 해제)입니다.
 * 새로 고를 때 전체 6개를 넘으면 원래 필터를 그대로 반환합니다.
 */
export function setCourseDuration(
  filters: CourseFilterState,
  durationId: CourseDurationId | null,
): CourseFilterState {
  if (filters.durationId === durationId) return filters;
  const next = { ...filters, durationId };
  return getCourseFilterCount(next) > MAX_COURSE_FILTERS ? filters : next;
}

/** 정렬 파라미터를 정규화합니다. 알 수 없는 값은 인기순입니다. */
export function normalizeCourseSort(value: string | string[] | undefined): CourseSort {
  return value === 'LATEST' ? 'LATEST' : 'POPULAR';
}

/** 검색어 파라미터를 앞뒤 공백을 지운 문자열로 정규화합니다. */
export function normalizeCourseQuery(value: string | string[] | undefined) {
  return typeof value === 'string' ? value.trim() : '';
}

function isCourseConceptId(value: string): value is CourseConceptId {
  return courseConcepts.some((concept) => concept.id === value);
}

function isCourseDurationId(value: string): value is CourseDurationId {
  return courseDurations.some((duration) => duration.id === value);
}

/**
 * URL 검색 파라미터를 유효하고 중복 없는 코스 필터로 정규화합니다.
 * 지역 목록을 받기 전에는 코드 형식만 검사하고, 받은 뒤에는 실제 소속까지 검증합니다.
 * 알 수 없는 값은 버리고 콘셉트 2개·시간 1개·전체 6개 제한을 지킵니다.
 *
 * @param params URL 검색 파라미터
 * @param regionOptions 검증에 사용할 지역 옵션 목록
 */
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

/** 화면에서 고친 필터와 URL에서 복원한 필터를 같은 규칙으로 검증합니다. */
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

/**
 * 검색어·필터·정렬을 `/courses` 경로로 직렬화합니다. 조건이 없으면 코스 홈(`/courses`)입니다.
 * 정렬은 인기순이 기본이라 최신 등록순일 때만 붙입니다.
 */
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
  /** 이 칩을 지운 뒤의 필터 */
  next: CourseFilterState;
}

/**
 * 선택한 필터를 칩 목록(지역 → 콘셉트 → 시간 순)으로 만듭니다.
 * 시/도 전체는 피그마처럼 "경기 전체"로 표시합니다.
 *
 * @param filters 코스 필터
 * @param regionOptions 이름을 찾을 지역 옵션 목록
 */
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

/**
 * 코스 제목·지역·콘셉트에 검색어의 모든 단어가 들어 있는지 확인합니다.
 * @param course 확인할 코스
 * @param query 검색어 (비어 있으면 항상 포함)
 */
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
 * 검색어와 선택 필터에 모두 맞는 코스를 정렬해 반환합니다.
 * 검색어·지역·콘셉트·시간은 AND, 여러 콘셉트는 OR로 비교합니다.
 *
 * @param courses 찾을 코스 목록
 * @param query 검색어
 * @param filters 선택 필터
 * @param sort 정렬 기준 (인기순: 좋아요 많은 순, 최신 등록순: 공개일 최신 순)
 * @param regionOptions 부모/자식 지역 매칭을 위한 지역 옵션 목록
 */
export function searchCourses(
  courses: readonly CourseSummary[],
  query: string,
  filters: CourseFilterState,
  sort: CourseSort,
  regionOptions: readonly RegionOption[] = [],
) {
  const conceptLabels: string[] = courseConcepts
    .filter((concept) => filters.conceptIds.includes(concept.id))
    .map((concept) => concept.label);
  const duration = courseDurations.find((option) => option.id === filters.durationId);

  return courses
    .filter(
      (course) =>
        matchesCourseQuery(course, query) &&
        matchesRegionSelections(course.location, filters.regions, regionOptions) &&
        (conceptLabels.length === 0 ||
          course.concepts.some((concept) => conceptLabels.includes(concept))) &&
        (!duration ||
          (course.durationMinutes > duration.minExclusive &&
            course.durationMinutes <= duration.maxInclusive)),
    )
    .sort((a, b) =>
      sort === 'LATEST'
        ? b.publishedAt.localeCompare(a.publishedAt)
        : b.likeCount - a.likeCount || b.publishedAt.localeCompare(a.publishedAt),
    );
}

/** 자동완성에 보여 줄 최대 코스 수입니다. 피그마 자동완성 패널 최대 높이(402px)에 맞춥니다. */
export const MAX_COURSE_SUGGESTIONS = 5;

/**
 * 검색어 자동완성 코스를 인기순으로 반환합니다. 검색어가 비면 빈 목록입니다.
 * @param courses 찾을 코스 목록
 * @param query 입력 중인 검색어
 */
export function getCourseSuggestions(courses: readonly CourseSummary[], query: string) {
  if (getQueryTerms(query).length === 0) return [];
  return searchCourses(courses, query, emptyCourseFilters, 'POPULAR').slice(
    0,
    MAX_COURSE_SUGGESTIONS,
  );
}
