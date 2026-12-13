import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getPopularCourses, getRecommendedCourses, likeCourse, toCourseThemeName } from './courses';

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

describe('테마 이름 변환', () => {
  it('이름은 그대로, 예전 코드는 이름으로 바꾸고, 모르는 값은 버린다', () => {
    expect(toCourseThemeName('로맨틱')).toBe('로맨틱');
    expect(toCourseThemeName('NATURE_FRIENDLY')).toBe('자연친화적');
    expect(toCourseThemeName('toString')).toBeUndefined();
    expect(toCourseThemeName('없는테마')).toBeUndefined();
  });
});
