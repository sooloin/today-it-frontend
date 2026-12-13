import {
  type CourseCardPlaceResponse,
  type CourseCardResponse,
  type CourseRegionResponse,
  MAX_RECOMMENDATION_THEMES,
  type MemberProfile,
  type PlaceCategory,
  type RecommendedCourseResponse,
  type RecommendedCoursesParams,
  toCourseThemeName,
} from '@/shared/api';

import type { CoursePlace, CourseSummary } from './course';

/** 제목이 비어 있는 코스에 대신 보여 주는 이름입니다. */
export const UNTITLED_COURSE_TITLE = '이름 없는 코스';

const isoDatePrefixPattern = /^(\d{4}-\d{2}-\d{2})/;

/** 장소 카테고리 코드의 표시 이름입니다. 장소 탭 필터와 같은 이름을 씁니다. */
export const coursePlaceCategoryLabels: Readonly<Record<PlaceCategory, string>> = {
  RESTAURANT: '음식점',
  CAFE_DESSERT: '카페·디저트',
  EXHIBITION_MUSEUM: '전시·박물관',
  PERFORMANCE: '공연',
  EXPERIENCE: '체험',
  PLAY_LEISURE: '놀이·레저',
  NATURE_WALK: '자연·산책',
  SHOPPING: '쇼핑',
  LANDMARK_VIEW: '명소·전망',
};

/**
 * 소요 시간(분)을 카드 태그 문구로 바꿉니다 (예: 180 → 3시간, 150 → 2시간 30분).
 * @param minutes 소요 시간(분)
 * @returns 소요 시간이 없거나 0 이하면 빈 문자열
 */
export function formatCourseDuration(minutes: number | null | undefined) {
  if (!minutes || minutes <= 0) return '';

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  if (hours === 0) return `${rest}분`;
  return rest === 0 ? `${hours}시간` : `${hours}시간 ${rest}분`;
}

/**
 * 코스 지역 응답을 표시 이름으로 바꿉니다 (예: 서울특별시 종로구).
 * @param region 코스 지역 응답
 * @returns 지역이 없으면 빈 문자열
 */
export function formatCourseRegion(region: CourseRegionResponse | null) {
  if (!region) return '';
  return [region.sidoName, region.sigunguName]
    .filter((name): name is string => Boolean(name?.trim()))
    .join(' ');
}

/**
 * 날짜·시간 문자열에서 날짜(YYYY-MM-DD)만 꺼냅니다.
 * @param dateTime ISO 형식 날짜·시간
 * @returns 형식이 다르면 빈 문자열
 */
function toIsoDate(dateTime: string | undefined) {
  return dateTime ? (isoDatePrefixPattern.exec(dateTime)?.[1] ?? '') : '';
}

/**
 * 코스 포함 장소를 방문 순서대로 카드 장소 정보로 바꿉니다.
 *
 * 장소별 지역이 내려오지 않아서 코스의 시·군·구(없으면 시·도) 이름을 함께 표시합니다.
 * @param places 코스 포함 장소 응답
 * @param region 코스 지역 응답
 */
export function toCoursePlaces(
  places: readonly CourseCardPlaceResponse[],
  region: CourseRegionResponse | null,
): CoursePlace[] {
  const areaName = region?.sigunguName?.trim() || region?.sidoName?.trim() || '';

  return [...places]
    .sort((a, b) => a.order - b.order)
    .map((place) => ({
      id: `${place.order}-${place.placeId}`,
      name: place.name,
      category: coursePlaceCategoryLabels[place.category],
      neighborhood: areaName,
      imageSrc: place.imageUrl ?? undefined,
    }));
}

/**
 * 코스 목록·추천 응답을 코스 카드가 쓰는 요약 정보로 맞춥니다.
 *
 * 표지 이미지는 응답에 없어서 방문 순서상 처음으로 이미지가 있는 장소의 사진을 씁니다.
 * 추천 응답에 소요 시간이나 생성일이 없으면 해당 값은 비워 둡니다.
 * @param response 코스 목록 또는 추천 응답의 카드 정보
 */
export function toCourseSummary(
  response: CourseCardResponse | RecommendedCourseResponse,
): CourseSummary {
  const durationMinutes = response.durationMinutes ?? null;
  const places = toCoursePlaces(response.places, response.region);

  return {
    id: String(response.courseId),
    title: response.title?.trim() || UNTITLED_COURSE_TITLE,
    region: formatCourseRegion(response.region),
    location: {
      regionId: response.region?.sidoCode ?? '',
      districtId: response.region?.sigunguCode ?? '',
    },
    durationLabel: formatCourseDuration(durationMinutes),
    durationMinutes,
    concepts: response.themes,
    coverImageSrc: places.find((place) => place.imageSrc)?.imageSrc,
    places,
    likeCount: response.likeCount,
    liked: response.liked,
    publishedAt: toIsoDate(response.createdAt),
  };
}

/**
 * 회원이 선호 지역이나 콘셉트를 하나라도 설정했는지 확인합니다.
 * @param profile 회원 프로필
 */
export function hasCoursePreference(
  profile: Pick<MemberProfile, 'preferredRegions' | 'preferredThemes'>,
) {
  return profile.preferredRegions.length > 0 || profile.preferredThemes.length > 0;
}

/**
 * 회원 취향으로 추천 코스 조회 조건을 만듭니다.
 *
 * 지역은 첫 번째 선호 지역의 시·도+시·군·구 5자리 코드, 테마는 코스 API가 받는 이름만 골라 최대 2개까지 보냅니다.
 * 소요 시간과 이동수단은 회원 취향에 없어서 보내지 않습니다.
 * @param profile 회원 프로필
 */
export function getCourseRecommendationParams(
  profile: Pick<MemberProfile, 'preferredRegions' | 'preferredThemes'>,
): RecommendedCoursesParams {
  const [region] = profile.preferredRegions;
  const themes = [
    ...new Set(
      profile.preferredThemes
        .map(toCourseThemeName)
        .filter((theme): theme is string => theme !== undefined),
    ),
  ].slice(0, MAX_RECOMMENDATION_THEMES);

  return {
    ...(region ? { region: `${region.sidoCode}${region.sigunguCode}` } : {}),
    ...(themes.length ? { themes } : {}),
  };
}
