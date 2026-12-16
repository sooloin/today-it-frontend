import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getAllCourses,
  getCourses,
  getPopularCourses,
  getRecommendedCourses,
  likeCourse,
  serializeCourseListParams,
  toCourseThemeName,
} from './courses';

const region = {
  sidoCode: '11',
  sidoName: '서울특별시',
  sigunguCode: '110',
  sigunguName: '종로구',
};

const recommendedCourse = {
  courseId: 7,
  title: '종로 산책 코스',
  courseSummary: null,
  places: [{ order: 0, placeId: 11, name: '경복궁', category: 'LANDMARK_VIEW', imageUrl: null }],
  region,
  themes: ['여유로움'],
  transport: 'WALKING',
  status: 'ACTIVE',
  visibility: 'PUBLIC',
  placeCount: 3,
  likeCount: 12,
  updatedAt: null,
};

function stubResponse(data: unknown, status = 200) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ success: status < 400, data }, { status })),
  );
}

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.test');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('코스 API', () => {
  it('인기 코스는 POPULAR 정렬과 페이지 크기로 조회한다', async () => {
    stubResponse({
      content: [{ ...recommendedCourse, durationMinutes: 180, createdAt: '2026-11-01T10:00:00' }],
      page: 0,
      size: 10,
      totalElements: 1,
      totalPages: 1,
    });

    const page = await getPopularCourses({ size: 10 });

    expect(fetch).toHaveBeenCalledWith(
      'https://api.test/api/v1/courses?sort=POPULAR&page=0&size=10',
      expect.anything(),
    );
    expect(page.content[0]?.durationMinutes).toBe(180);
  });

  it('추천 코스는 콘셉트를 같은 키로 반복하고 최대 2개만 보낸다', async () => {
    stubResponse({ courses: [recommendedCourse] });

    const result = await getRecommendedCourses({
      region: '11110',
      themes: ['로맨틱', '아늑함', '조용함'],
    });

    const url = new URL(vi.mocked(fetch).mock.calls[0]?.[0] as string);
    expect(url.pathname).toBe('/api/v1/courses/recommendations');
    expect(url.searchParams.get('region')).toBe('11110');
    expect(url.searchParams.getAll('themes')).toEqual(['로맨틱', '아늑함']);
    expect(result.courses).toHaveLength(1);
  });

  it('추천 조건이 없으면 쿼리 문자열 없이 조회한다', async () => {
    stubResponse({ courses: [] });

    await getRecommendedCourses();

    expect(fetch).toHaveBeenCalledWith(
      'https://api.test/api/v1/courses/recommendations',
      expect.anything(),
    );
  });

  it('지역이 비어 있는 개발 서버 응답도 받는다', async () => {
    stubResponse({ courses: [{ ...recommendedCourse, region: null }] });

    await expect(getRecommendedCourses()).resolves.toMatchObject({
      courses: [{ region: null }],
    });
  });

  it('추천 응답에 소요 시간과 생성일이 없어도 받는다', async () => {
    stubResponse({ courses: [recommendedCourse] });

    await expect(getRecommendedCourses()).resolves.toMatchObject({
      courses: [{ courseId: 7, places: [{ name: '경복궁' }] }],
    });
  });

  it('좋아요 여부를 받고, 값이 빠져 오면 false로 본다', async () => {
    stubResponse({ courses: [{ ...recommendedCourse, liked: true }, recommendedCourse] });

    const { courses } = await getRecommendedCourses();

    expect(courses.map((course) => course.liked)).toEqual([true, false]);
  });

  it('응답 형식이 다르면 오류를 낸다', async () => {
    stubResponse({ courses: [{ ...recommendedCourse, courseId: '7' }] });

    await expect(getRecommendedCourses()).rejects.toThrow();
  });

  it('이미 좋아요한 코스는 409 ApiError로 전달한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json(
            { success: false, code: 'COURSE_ALREADY_LIKED', message: '이미 좋아요를 누른 코스' },
            { status: 409 },
          ),
        ),
    );

    await expect(likeCourse(7)).rejects.toMatchObject({
      status: 409,
      code: 'COURSE_ALREADY_LIKED',
    });
    expect(fetch).toHaveBeenCalledWith(
      'https://api.test/api/v1/courses/7/like',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});

describe('코스 목록 조회', () => {
  const listCourse = {
    ...recommendedCourse,
    durationMinutes: 180,
    createdAt: '2026-11-01T10:00:00',
  };

  it('조건이 없으면 기본 정렬(최신순)과 페이지만 보낸다', () => {
    expect(serializeCourseListParams()).toEqual({ page: 0, size: 20, sort: 'LATEST' });
  });

  it('빈 지역과 ALL 소요 시간은 보내지 않는다', () => {
    expect(serializeCourseListParams({ regions: [], themes: [], duration: 'ALL' })).toEqual({
      page: 0,
      size: 20,
      sort: 'LATEST',
    });
  });

  it('지역은 JSON 문자열, 콘셉트는 같은 키 반복으로 보낸다', async () => {
    stubResponse({ content: [listCourse], page: 1, size: 8, totalElements: 9, totalPages: 2 });

    const page = await getCourses({
      regions: [{ sidoCode: '41', sigunguCodes: ['110', '111'] }],
      themes: ['로맨틱', '아늑함'],
      duration: 'TWO_TO_FOUR_HOURS',
      sort: 'POPULAR',
      page: 1,
      size: 8,
    });

    const url = new URL(vi.mocked(fetch).mock.calls[0]?.[0] as string);
    expect(url.pathname).toBe('/api/v1/courses');
    expect(url.searchParams.get('regions')).toBe(
      '[{"sidoCode":"41","sigunguCodes":["110","111"]}]',
    );
    expect(url.searchParams.getAll('themes')).toEqual(['로맨틱', '아늑함']);
    expect(url.searchParams.get('duration')).toBe('TWO_TO_FOUR_HOURS');
    expect(url.searchParams.get('sort')).toBe('POPULAR');
    expect(url.searchParams.get('page')).toBe('1');
    expect(url.searchParams.get('size')).toBe('8');
    expect(page.totalElements).toBe(9);
  });

  it('콘셉트가 3개 이상이면 요청하지 않는다', () => {
    expect(() => serializeCourseListParams({ themes: ['로맨틱', '아늑함', '조용함'] })).toThrow();
  });

  it('전체 조회는 100개씩 마지막 페이지까지 이어 받는다', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          success: true,
          data: { content: [listCourse], page: 0, size: 100, totalElements: 2, totalPages: 2 },
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          success: true,
          data: {
            content: [{ ...listCourse, courseId: 8 }],
            page: 1,
            size: 100,
            totalElements: 2,
            totalPages: 2,
          },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const courses = await getAllCourses({ sort: 'POPULAR' });

    expect(courses.map((course) => course.courseId)).toEqual([7, 8]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const secondUrl = new URL(fetchMock.mock.calls[1]?.[0] as string);
    expect(secondUrl.searchParams.get('page')).toBe('1');
    expect(secondUrl.searchParams.get('size')).toBe('100');
  });
});

describe('테마 이름 변환', () => {
  it('이름은 그대로, 예전 코드는 이름으로 바꾸고, 모르는 값은 버린다', () => {
    expect(toCourseThemeName('로맨틱')).toBe('로맨틱');
    expect(toCourseThemeName('NATURE_FRIENDLY')).toBe('자연친화적');
    expect(toCourseThemeName('toString')).toBeUndefined();
    expect(toCourseThemeName('없는테마')).toBeUndefined();
  });
});
