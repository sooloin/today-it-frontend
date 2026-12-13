import { describe, expect, it } from 'vitest';

import { regionOptionFixtures as regions } from '@/features/region-filter';

import {
  type CourseFilterState,
  emptyCourseFilters,
  getCourseFilterChips,
  getCourseFilterCount,
  getCourseSearchHref,
  getCourseSuggestions,
  MAX_COURSE_SUGGESTIONS,
  normalizeCourseFilters,
  normalizeCourseSort,
  searchCourses,
  setCourseDuration,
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

describe('코스 검색', () => {
  it('부모 시/군구(수원시)를 고르면 하위 구(팔달구·영통구) 코스가 포함된다', () => {
    const result = searchCourses(
      searchableCourses,
      '',
      { ...emptyCourseFilters, regions: [suwon] },
      'POPULAR',
      regions,
    );
    expect(result).toHaveLength(8);
    expect(result.every((course) => course.location.regionId === '41')).toBe(true);
  });

  it('검색어·콘셉트(OR)·시간을 모두 만족하는 코스만 남긴다', () => {
    const result = searchCourses(
      searchableCourses,
      '행궁동',
      { regions: [], conceptIds: ['romantic', 'quiet'], durationId: 'BETWEEN_2H_4H' },
      'POPULAR',
      regions,
    );
    expect(result.map((course) => course.title)).toEqual([
      '수원화성 야경 코스',
      '행궁동 로맨틱 산책 코스',
      '수원천 노을 산책',
    ]);
  });

  it('2시간 이하는 120분을 포함하고 2~4시간은 120분을 포함하지 않는다', () => {
    const under = searchCourses(
      searchableCourses,
      '',
      setCourseDuration(emptyCourseFilters, 'UNDER_2H'),
      'POPULAR',
    );
    const between = searchCourses(
      searchableCourses,
      '',
      setCourseDuration(emptyCourseFilters, 'BETWEEN_2H_4H'),
      'POPULAR',
    );
    expect(under.some((course) => course.durationMinutes === 120)).toBe(true);
    expect(
      between.every(
        (course) =>
          course.durationMinutes !== null &&
          course.durationMinutes > 120 &&
          course.durationMinutes <= 240,
      ),
    ).toBe(true);
  });

  it('소요 시간을 모르는 코스는 시간 필터에서 제외한다', () => {
    const unknownDuration = { ...searchableCourses[0]!, id: 'unknown', durationMinutes: null };
    const result = searchCourses(
      [unknownDuration],
      '',
      setCourseDuration(emptyCourseFilters, 'UNDER_2H'),
      'POPULAR',
    );

    expect(result).toEqual([]);
    expect(searchCourses([unknownDuration], '', emptyCourseFilters, 'POPULAR')).toHaveLength(1);
  });

  it('인기순은 좋아요 많은 순, 최신 등록순은 공개일 최신 순이다', () => {
    const popular = searchCourses(searchableCourses, '', emptyCourseFilters, 'POPULAR');
    const latest = searchCourses(searchableCourses, '', emptyCourseFilters, 'LATEST');
    expect(popular[0].likeCount).toBe(
      Math.max(...searchableCourses.map((course) => course.likeCount)),
    );
    expect(latest[0].publishedAt >= latest.at(-1)!.publishedAt).toBe(true);
  });

  it('자동완성은 검색어가 있을 때만 최대 5개를 준다', () => {
    expect(getCourseSuggestions(searchableCourses, '  ')).toEqual([]);
    expect(getCourseSuggestions(searchableCourses, '행궁동')).toHaveLength(MAX_COURSE_SUGGESTIONS);
    expect(
      getCourseSuggestions(searchableCourses, '성수').every((course) =>
        course.region.includes('성수'),
      ),
    ).toBe(true);
  });
});
