import { z } from 'zod';

import { apiRequest } from './api-client';
import type { PreferredTheme } from './member';
import { placeCategorySchema, placeRegionFilterSchema } from './places';

export const courseTransportSchema = z.enum(['CAR', 'WALKING', 'PUBLIC_TRANSPORT']);

export const courseRegionSchema = z.object({
  sidoCode: z.string(),
  sidoName: z.string(),
  sigunguCode: z.string().nullable(),
  sigunguName: z.string().nullable(),
});

/** 코스 카드에 겹쳐 보여 주는 포함 장소 요약입니다. */
export const courseCardPlaceSchema = z.object({
  /** 방문 순서 (0부터 시작) */
  order: z.number().int().nonnegative(),
  placeId: z.number().int(),
  name: z.string(),
  category: placeCategorySchema,
  imageUrl: z.string().nullable(),
});

/** 코스 목록 응답의 카드 정보입니다. 표지 이미지는 따로 내려오지 않아 장소 이미지를 씁니다. */
export const courseCardSchema = z.object({
  courseId: z.number().int(),
  title: z.string().nullable(),
  courseSummary: z.string().nullable(),
  places: z.array(courseCardPlaceSchema),
  /** 스펙에서도 `null`을 허용합니다. */
  region: courseRegionSchema.nullable(),
  /** 콘셉트 이름 목록 (예: 로맨틱) */
  themes: z.array(z.string()),
  durationMinutes: z.number().int().nullable(),
  transport: courseTransportSchema.nullable(),
  status: z.enum(['DRAFT', 'ACTIVE', 'DELETED']),
  visibility: z.enum(['PUBLIC', 'PRIVATE']),
  placeCount: z.number().int().nonnegative(),
  likeCount: z.number().int().nonnegative(),
  /** 현재 회원의 좋아요 여부. 비회원이면 `false`이고, 값이 빠져 와도 `false`로 봅니다. */
  liked: z.boolean().default(false),
  createdAt: z.string(),
  updatedAt: z.string().nullable(),
});

/**
 * 추천 코스 응답의 카드 정보입니다. 스펙은 목록 카드와 같지만, 이전 스펙에서 빠져 있던
 * 소요 시간과 생성일은 없어도 화면이 깨지지 않도록 선택 값으로 받습니다.
 */
export const recommendedCourseSchema = courseCardSchema.extend({
  durationMinutes: z.number().int().nullable().optional(),
  createdAt: z.string().optional(),
});

export const coursesPageSchema = z.object({
  content: z.array(courseCardSchema),
  page: z.number().int().nonnegative(),
  size: z.number().int().min(1).max(100),
  totalElements: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

export const recommendedCoursesSchema = z.object({
  courses: z.array(recommendedCourseSchema),
});

export type CourseTransport = z.infer<typeof courseTransportSchema>;
export type CourseRegionResponse = z.infer<typeof courseRegionSchema>;
export type CourseCardPlaceResponse = z.infer<typeof courseCardPlaceSchema>;
export type RecommendedCourseResponse = z.infer<typeof recommendedCourseSchema>;
export type CourseCardResponse = z.infer<typeof courseCardSchema>;
export type CoursesPage = z.infer<typeof coursesPageSchema>;
export type RecommendedCoursesResponse = z.infer<typeof recommendedCoursesSchema>;

/** 회원 선호 콘셉트 코드와 코스 API가 받는 콘셉트 이름의 대응입니다. */
export const courseThemeNames: Readonly<Record<PreferredTheme, string>> = {
  QUIET: '조용함',
  ROMANTIC: '로맨틱',
  COZY: '아늑함',
  EMOTIONAL: '감성적',
  LIVELY: '활기참',
  UNIQUE: '이색적',
  RELAXED: '여유로움',
  LUXURIOUS: '고급스러움',
  RETRO: '레트로',
  NATURE_FRIENDLY: '자연친화적',
};

const courseThemeNameSet: ReadonlySet<string> = new Set(Object.values(courseThemeNames));

/**
 * 테마 값을 코스 API가 받는 콘셉트 이름으로 맞춥니다.
 *
 * 회원 프로필은 테마를 이름(예: 로맨틱)으로 주지만, 예전 응답의 코드(예: ROMANTIC)도 이름으로 바꿉니다.
 * @param value 테마 이름 또는 코드
 * @returns 지원하지 않는 값이면 `undefined`
 */
export function toCourseThemeName(value: string): string | undefined {
  if (courseThemeNameSet.has(value)) return value;
  return Object.hasOwn(courseThemeNames, value)
    ? courseThemeNames[value as PreferredTheme]
    : undefined;
}

/** 추천 코스 조회에 함께 보낼 수 있는 콘셉트 최대 개수입니다. */
export const MAX_RECOMMENDATION_THEMES = 2;

export interface PopularCoursesParams {
  page?: number;
  size?: number;
}

export interface RecommendedCoursesParams {
  /** 시·도 2자리 또는 시·도+시·군·구 5자리 코드 */
  region?: string;
  /** 콘셉트 이름 (최대 2개) */
  themes?: readonly string[];
}

type RequestOptions = { signal?: AbortSignal };

/** 코스 목록 소요 시간 구간입니다. `ALL`이면 시간 조건을 걸지 않습니다. */
export const courseDurationSchema = z.enum([
  'ALL',
  'UNDER_2_HOURS',
  'TWO_TO_FOUR_HOURS',
  'OVER_4_HOURS',
]);

/** 코스 목록 조회에 함께 보낼 수 있는 콘셉트 최대 개수입니다. */
export const MAX_COURSE_LIST_THEMES = 2;

const courseListParamsSchema = z.object({
  /** 시·도와 시·군·구 코드 목록. 하위 구 코드는 서버가 자동으로 넣지 않습니다. */
  regions: z.array(placeRegionFilterSchema).optional(),
  /** 콘셉트 이름 (최대 2개) */
  themes: z.array(z.string()).max(MAX_COURSE_LIST_THEMES).optional(),
  duration: courseDurationSchema.optional(),
  transport: courseTransportSchema.optional(),
  sort: z.enum(['LATEST', 'POPULAR']).default('LATEST'),
  page: z.number().int().nonnegative().default(0),
  size: z.number().int().min(1).max(100).default(20),
});

export type CourseDuration = z.infer<typeof courseDurationSchema>;
export type CourseListParams = Omit<z.input<typeof courseListParamsSchema>, 'page'>;
export type CourseListPageParams = CourseListParams & { page?: number };

/**
 * 코스 목록 조건을 API 쿼리로 바꿉니다.
 *
 * 빈 `regions`를 보내면 서버가 400을 주므로 지역이 없으면 빼고, `ALL` 소요 시간도 생략합니다.
 * @param params 코스 목록 조건
 */
export function serializeCourseListParams(params: CourseListPageParams = {}) {
  const { regions, themes, duration, transport, sort, page, size } =
    courseListParamsSchema.parse(params);
  return {
    page,
    size,
    sort,
    ...(regions?.length ? { regions: JSON.stringify(regions) } : {}),
    ...(themes?.length ? { themes } : {}),
    ...(duration && duration !== 'ALL' ? { duration } : {}),
    ...(transport ? { transport } : {}),
  };
}

/** 조건에 맞는 코스 목록 한 페이지를 조회합니다. 로그인하면 `liked`가 회원 기준으로 옵니다. */
export async function getCourses(
  params: CourseListPageParams = {},
  { signal }: RequestOptions = {},
): Promise<CoursesPage> {
  const data = await apiRequest<unknown>('/api/v1/courses', {
    query: serializeCourseListParams(params),
    signal,
  });
  return coursesPageSchema.parse(data);
}

/** 한 번에 받을 수 있는 최대 개수(100개)로 조건에 맞는 코스를 끝까지 조회합니다. */
export async function getAllCourses(
  params: CourseListParams = {},
  options: RequestOptions = {},
): Promise<CourseCardResponse[]> {
  const request = { ...params, size: 100 };
  const firstPage = await getCourses({ ...request, page: 0 }, options);
  const courses = [...firstPage.content];
  for (let page = 1; page < firstPage.totalPages; page += 1) {
    const nextPage = await getCourses({ ...request, page }, options);
    courses.push(...nextPage.content);
  }
  return courses;
}

/** 인기순 코스 목록을 조회합니다. */
export async function getPopularCourses(
  { page = 0, size = 10 }: PopularCoursesParams = {},
  { signal }: RequestOptions = {},
): Promise<CoursesPage> {
  const data = await apiRequest<unknown>('/api/v1/courses', {
    query: { sort: 'POPULAR', page, size },
    signal,
  });
  return coursesPageSchema.parse(data);
}

/** 로그인한 회원의 추천 코스를 조회합니다. 개인화 정보가 없으면 서버가 인기순으로 대체합니다. */
export async function getRecommendedCourses(
  { region, themes }: RecommendedCoursesParams = {},
  { signal }: RequestOptions = {},
): Promise<RecommendedCoursesResponse> {
  const data = await apiRequest<unknown>('/api/v1/courses/recommendations', {
    query: {
      ...(region ? { region } : {}),
      ...(themes?.length ? { themes: themes.slice(0, MAX_RECOMMENDATION_THEMES) } : {}),
    },
    signal,
  });
  return recommendedCoursesSchema.parse(data);
}

/** 코스에 좋아요를 등록합니다. 이미 좋아요한 코스면 `409 COURSE_ALREADY_LIKED`가 발생합니다. */
export async function likeCourse(courseId: number): Promise<void> {
  z.number().int().positive().parse(courseId);
  await apiRequest<unknown>(`/api/v1/courses/${courseId}/like`, { method: 'POST' });
}
