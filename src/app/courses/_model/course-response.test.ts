import { describe, expect, it } from 'vitest';

import type {
  CourseCardPlaceResponse,
  CourseCardResponse,
  RecommendedCourseResponse,
} from '@/shared/api';

import {
  formatCourseDuration,
  formatCourseRegion,
  getCourseRecommendationParams,
  hasCoursePreference,
  toCourseSummary,
  UNTITLED_COURSE_TITLE,
} from './course-response';

const places: CourseCardPlaceResponse[] = [
  {
    order: 1,
    placeId: 12,
    name: '종로 카페거리',
    category: 'CAFE_DESSERT',
    imageUrl: 'https://cdn.test/cafe.jpg',
  },
  { order: 0, placeId: 11, name: '경복궁', category: 'LANDMARK_VIEW', imageUrl: null },
];

const recommended: RecommendedCourseResponse = {
  courseId: 7,
  title: '종로 산책 코스',
  courseSummary: '고궁을 따라 걷는 코스',
  places,
  region: { sidoCode: '11', sidoName: '서울특별시', sigunguCode: '110', sigunguName: '종로구' },
  themes: ['여유로움', '레트로'],
  transport: 'WALKING',
  status: 'ACTIVE',
  visibility: 'PUBLIC',
  placeCount: 3,
  likeCount: 12,
  liked: false,
  updatedAt: null,
};

const card: CourseCardResponse = {
  ...recommended,
  durationMinutes: 150,
  createdAt: '2026-11-05T09:30:00',
};

describe('코스 응답 변환', () => {
  it('목록 응답을 카드 요약 정보로 바꾼다', () => {
    expect(toCourseSummary(card)).toEqual({
      id: '7',
      title: '종로 산책 코스',
      region: '서울특별시 종로구',
      location: { regionId: '11', districtId: '110' },
      durationLabel: '2시간 30분',
      durationMinutes: 150,
      concepts: ['여유로움', '레트로'],
      coverImageSrc: 'https://cdn.test/cafe.jpg',
      places: [
        {
          id: '0-11',
          name: '경복궁',
          category: '명소·전망',
          neighborhood: '종로구',
          imageSrc: undefined,
        },
        {
          id: '1-12',
          name: '종로 카페거리',
          category: '카페·디저트',
          neighborhood: '종로구',
          imageSrc: 'https://cdn.test/cafe.jpg',
        },
      ],
      likeCount: 12,
      liked: false,
      publishedAt: '2026-11-05',
    });
  });

  it('서버가 알려 준 좋아요 여부를 그대로 넘긴다', () => {
    expect(toCourseSummary({ ...card, liked: true }).liked).toBe(true);
  });

  it('추천 응답은 소요 시간과 날짜를 비워 둔다', () => {
    const summary = toCourseSummary(recommended);

    expect(summary.durationMinutes).toBeNull();
    expect(summary.durationLabel).toBe('');
    expect(summary.publishedAt).toBe('');
  });

  it('제목·표지·시군구가 없으면 대체 값을 쓴다', () => {
    const summary = toCourseSummary({
      ...recommended,
      title: '  ',
      places: places.map((place) => ({ ...place, imageUrl: null })),
      region: { sidoCode: '50', sidoName: '제주특별자치도', sigunguCode: null, sigunguName: null },
    });

    expect(summary.title).toBe(UNTITLED_COURSE_TITLE);
    expect(summary.coverImageSrc).toBeUndefined();
    expect(summary.region).toBe('제주특별자치도');
    expect(summary.location).toEqual({ regionId: '50', districtId: '' });
    expect(summary.places[0]?.neighborhood).toBe('제주특별자치도');
  });

  it('지역이 없으면 지역 표시를 비워 둔다', () => {
    const summary = toCourseSummary({ ...card, region: null });

    expect(summary.region).toBe('');
    expect(summary.location).toEqual({ regionId: '', districtId: '' });
  });

  it('소요 시간을 시간·분 단위 문구로 바꾼다', () => {
    expect(formatCourseDuration(180)).toBe('3시간');
    expect(formatCourseDuration(45)).toBe('45분');
    expect(formatCourseDuration(0)).toBe('');
    expect(formatCourseDuration(null)).toBe('');
  });

  it('지역 이름을 시도·시군구 순서로 잇는다', () => {
    expect(formatCourseRegion(recommended.region)).toBe('서울특별시 종로구');
  });
});

describe('추천 조회 조건', () => {
  it('첫 선호 지역을 5자리 코드로, 선호 테마 이름을 최대 2개 보낸다', () => {
    expect(
      getCourseRecommendationParams({
        preferredRegions: [
          { sidoCode: '11', sigunguCode: '440' },
          { sidoCode: '26', sigunguCode: '350' },
        ],
        preferredThemes: ['로맨틱', '아늑함', '조용함'],
      }),
    ).toEqual({ region: '11440', themes: ['로맨틱', '아늑함'] });
  });

  it('예전 테마 코드는 이름으로 바꾸고, 지원하지 않는 값과 중복은 뺀다', () => {
    expect(
      getCourseRecommendationParams({
        preferredRegions: [],
        preferredThemes: ['없는테마', 'ROMANTIC', '로맨틱', '레트로'],
      }),
    ).toEqual({ themes: ['로맨틱', '레트로'] });
  });

  it('취향이 없으면 빈 조건을 만든다', () => {
    expect(getCourseRecommendationParams({ preferredRegions: [], preferredThemes: [] })).toEqual(
      {},
    );
  });

  it('선호 지역이나 콘셉트가 하나라도 있으면 취향을 설정한 것으로 본다', () => {
    expect(hasCoursePreference({ preferredRegions: [], preferredThemes: [] })).toBe(false);
    expect(hasCoursePreference({ preferredRegions: [], preferredThemes: ['레트로'] })).toBe(true);
    expect(
      hasCoursePreference({
        preferredRegions: [{ sidoCode: '11', sigunguCode: '110' }],
        preferredThemes: [],
      }),
    ).toBe(true);
  });
});
