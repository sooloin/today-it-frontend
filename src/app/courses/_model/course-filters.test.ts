import { describe, expect, it } from 'vitest';

import { regionOptionFixtures as regions } from '@/features/region-filter';

import {
  type CourseFilterState,
  emptyCourseFilters,
  filterCoursesByQuery,
  getCourseFilterChips,
  getCourseFilterCount,
  getCourseSearchHref,
  getCourseSuggestions,
  MAX_COURSE_SUGGESTIONS,
  normalizeCourseFilters,
  normalizeCourseSort,
  setCourseDuration,
  toCourseApiParams,
  toggleCourseConcept,
  validateCourseFilters,
} from './course-filters';
import { searchableCourses } from './courses.fixtures';

const suwon = { regionId: '41', districtIds: ['110'] };

describe('코스 필터 개수와 제한', () => {
  it('시/도 전체 1개, 시/군/구 수, 콘셉트 수, 시간 1개를 더한다', () => {
    expect(getCourseFilterCount(emptyCourseFilters)).toBe(0);
    expect(
      getCourseFilterCount({
        regions: [{ regionId: '11', districtIds: ['110', '140', '200'] }],
        conceptIds: ['romantic', 'cozy'],
        durationId: 'OVER_4H',
      }),
    ).toBe(6);
    expect(
      getCourseFilterCount({
        ...emptyCourseFilters,
        regions: [{ regionId: '41', districtIds: [] }],
      }),
    ).toBe(1);
  });

  it('콘셉트는 최대 2개까지 고르고, 다시 누르면 해제한다', () => {
    const one = toggleCourseConcept(emptyCourseFilters, 'romantic');
    const two = toggleCourseConcept(one, 'cozy');
    expect(two.conceptIds).toEqual(['romantic', 'cozy']);
    expect(toggleCourseConcept(two, 'quiet')).toBe(two);
    expect(toggleCourseConcept(two, 'romantic').conceptIds).toEqual(['cozy']);
  });

  it('시간은 하나만 선택되고 null이면 전체(해제)다', () => {
    const short = setCourseDuration(emptyCourseFilters, 'UNDER_2H');
    expect(setCourseDuration(short, 'OVER_4H').durationId).toBe('OVER_4H');
    expect(setCourseDuration(short, null).durationId).toBeNull();
    expect(setCourseDuration(short, 'UNDER_2H')).toBe(short);
  });
});

describe('코스 필터 URL', () => {
  it('검색어·지역·콘셉트·시간을 URL로 만들고 다시 같은 필터로 읽는다', () => {
    const filters: CourseFilterState = {
      regions: [suwon],
      conceptIds: ['romantic', 'cozy'],
      durationId: 'BETWEEN_2H_4H',
    };
    const href = getCourseSearchHref(' 행궁동 ', filters);
    expect(href).toBe(
      '/courses?q=%ED%96%89%EA%B6%81%EB%8F%99&region=41&district=41%3A110&concept=romantic&concept=cozy&duration=BETWEEN_2H_4H',
    );
    const params = Object.fromEntries(
      [...new URL(href, 'https://todayit.test').searchParams.keys()].map((key) => [
        key,
        new URL(href, 'https://todayit.test').searchParams.getAll(key),
      ]),
    );
    expect(normalizeCourseFilters(params, regions)).toEqual(filters);
  });

  it('조건이 없으면 코스 홈, 최신 등록순일 때만 sort를 붙인다', () => {
    expect(getCourseSearchHref('  ', emptyCourseFilters, 'LATEST')).toBe('/courses');
    expect(getCourseSearchHref('성수', emptyCourseFilters, 'POPULAR')).toBe(
      '/courses?q=%EC%84%B1%EC%88%98',
    );
    expect(getCourseSearchHref('성수', emptyCourseFilters, 'LATEST')).toBe(
      '/courses?q=%EC%84%B1%EC%88%98&sort=LATEST',
    );
    expect(normalizeCourseSort('LATEST')).toBe('LATEST');
    expect(normalizeCourseSort('NOPE')).toBe('POPULAR');
  });

  it('잘못된 값을 버리고 콘셉트 2개·시간 1개·시/군/구 3개로 자른다', () => {
    expect(
      normalizeCourseFilters({
        region: ['11', 'xx'],
        district: ['11:110', '11:140', '11:170', '11:200', 'abc'],
        concept: ['romantic', 'nope', 'romantic', 'cozy', 'quiet'],
        duration: ['NOPE', 'OVER_4H', 'UNDER_2H'],
      }),
    ).toEqual({
      regions: [{ regionId: '11', districtIds: ['110', '140', '170'] }],
      conceptIds: ['romantic', 'cozy'],
      durationId: 'OVER_4H',
    });
  });

  it('지역 목록을 받으면 없는 시/군/구를 버린다', () => {
    expect(
      validateCourseFilters(
        { ...emptyCourseFilters, regions: [{ regionId: '11', districtIds: ['110', '999'] }] },
        regions,
      ).regions,
    ).toEqual([{ regionId: '11', districtIds: ['110'] }]);
  });
});

describe('선택한 필터 칩', () => {
  it('지역 → 콘셉트 → 시간 순이고 시/도 전체는 "전체"를 붙인다', () => {
    const filters: CourseFilterState = {
      regions: [{ regionId: '41', districtIds: [] }],
      conceptIds: ['romantic'],
      durationId: 'BETWEEN_2H_4H',
    };
    const chips = getCourseFilterChips(filters, regions);
    expect(chips.map((chip) => chip.label)).toEqual(['경기 전체', '로맨틱', '2~4시간']);
    expect(chips[0].next.regions).toEqual([]);
    expect(chips[2].next.durationId).toBeNull();
  });

  it('시/군/구 칩을 지우면 그 시/군/구만 빠진다', () => {
    const chips = getCourseFilterChips(
      { ...emptyCourseFilters, regions: [{ regionId: '41', districtIds: ['110', '130'] }] },
      regions,
    );
    expect(chips.map((chip) => chip.label)).toEqual(['수원시', '성남시']);
    expect(chips[0].next.regions).toEqual([{ regionId: '41', districtIds: ['130'] }]);
  });
});

describe('코스 필터를 목록 API 조건으로 변환', () => {
  it('필터가 없으면 정렬만 보낸다', () => {
    expect(toCourseApiParams(emptyCourseFilters, 'POPULAR')).toEqual({ sort: 'POPULAR' });
    expect(toCourseApiParams(emptyCourseFilters, 'LATEST')).toEqual({ sort: 'LATEST' });
  });

  it('시/도 전체는 빈 시/군/구 목록으로 보낸다', () => {
    expect(
      toCourseApiParams(
        { ...emptyCourseFilters, regions: [{ regionId: '11', districtIds: [] }] },
        'POPULAR',
        regions,
      ).regions,
    ).toEqual([{ sidoCode: '11', sigunguCodes: [] }]);
  });

  it('부모 시/군/구(수원시)를 고르면 하위 구 코드도 함께 보낸다', () => {
    const [region] = toCourseApiParams(
      { ...emptyCourseFilters, regions: [suwon] },
      'POPULAR',
      regions,
    ).regions!;
    expect(region?.sidoCode).toBe('41');
    expect(region?.sigunguCodes[0]).toBe('110');
    expect(region?.sigunguCodes.length).toBeGreaterThan(1);
  });

  it('콘셉트는 API 콘셉트 이름으로, 소요 시간은 API 구간 값으로 바꾼다', () => {
    expect(
      toCourseApiParams(
        { regions: [], conceptIds: ['romantic', 'quiet'], durationId: 'BETWEEN_2H_4H' },
        'LATEST',
      ),
    ).toEqual({ sort: 'LATEST', themes: ['조용함', '로맨틱'], duration: 'TWO_TO_FOUR_HOURS' });
    expect(toCourseApiParams(setCourseDuration(emptyCourseFilters, 'UNDER_2H'), 'POPULAR')).toEqual(
      { sort: 'POPULAR', duration: 'UNDER_2_HOURS' },
    );
    expect(toCourseApiParams(setCourseDuration(emptyCourseFilters, 'OVER_4H'), 'POPULAR')).toEqual({
      sort: 'POPULAR',
      duration: 'OVER_4_HOURS',
    });
  });
});

describe('코스 검색어', () => {
  it('제목·지역·콘셉트에 검색어의 모든 단어가 있는 코스만 순서대로 남긴다', () => {
    const result = filterCoursesByQuery(searchableCourses, '행궁동 로맨틱');
    expect(result.length).toBeGreaterThan(0);
    expect(
      result.every((course) =>
        ['행궁동', '로맨틱'].every((term) =>
          [course.title, course.region, ...course.concepts].join(' ').includes(term),
        ),
      ),
    ).toBe(true);
    const order = result.map((course) => searchableCourses.indexOf(course));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('검색어가 비어 있으면 목록을 그대로 준다', () => {
    expect(filterCoursesByQuery(searchableCourses, '  ')).toEqual(searchableCourses);
  });

  it('자동완성은 검색어가 있을 때만 앞에서부터 최대 5개를 준다', () => {
    expect(getCourseSuggestions(searchableCourses, '  ')).toEqual([]);
    expect(getCourseSuggestions(searchableCourses, '행궁동')).toEqual(
      filterCoursesByQuery(searchableCourses, '행궁동').slice(0, MAX_COURSE_SUGGESTIONS),
    );
    expect(getCourseSuggestions(searchableCourses, '행궁동')).toHaveLength(MAX_COURSE_SUGGESTIONS);
  });
});
