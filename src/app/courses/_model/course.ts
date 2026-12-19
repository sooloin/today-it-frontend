/** 코스에 포함된 장소의 요약 정보입니다. */
export interface CoursePlace {
  id: string;
  name: string;
  /** 장소 카테고리 이름 (예: 카페·디저트) */
  category: string;
  /** 동 단위 지역 이름 (예: 성수동) */
  neighborhood: string;
  imageSrc?: string;
}

/** 코스 홈과 목록에서 사용하는 코스 요약 정보입니다. */
export interface CourseSummary {
  id: string;
  title: string;
  /** 코스 지역 표시 이름 (예: 서울 성동구 성수동) */
  region: string;
  /** 시/도·시/군/구 코드입니다 (지역 API와 같음). */
  location: { regionId: string; districtId: string };
  /** 소요 시간 표시 이름 (예: 3시간). 소요 시간을 모르면 빈 문자열입니다. */
  durationLabel: string;
  /** 소요 시간(분)입니다. 추천 응답처럼 소요 시간이 없으면 `null`입니다. */
  durationMinutes: number | null;
  /** 코스 콘셉트 이름 목록 */
  concepts: readonly string[];
  coverImageSrc?: string;
  /** 방문 순서대로 정렬한 장소 목록 */
  places: readonly CoursePlace[];
  likeCount: number;
  /** 현재 회원이 좋아요한 코스인지 여부. 값이 없으면 좋아요하지 않은 것으로 봅니다. */
  liked?: boolean;
  /** 공개 확정일 (YYYY-MM-DD). 추천 응답처럼 날짜가 없으면 빈 문자열입니다. */
  publishedAt: string;
}

/** 코스 카드 뒤에 겹쳐 보여 주는 최대 장소 수입니다. 피그마 Course Card의 Place=1~5 변형을 따릅니다. */
export const MAX_COURSE_CARD_PLACES = 5;

/** 코스 카드 태그로 보여 주는 최대 개수입니다. */
const MAX_COURSE_CARD_TAGS = 2;

const isoDatePattern = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * 코스 카드 뒤에 겹쳐 보여 줄 장소를 방문 순서대로 최대 개수까지 반환합니다.
 * @param places 방문 순서대로 정렬한 장소 목록
 */
export function getCourseCardPlaces(places: readonly CoursePlace[]) {
  return places.slice(0, MAX_COURSE_CARD_PLACES);
}

/**
 * 코스 카드에 표시할 태그를 소요 시간, 콘셉트 순서로 반환합니다.
 * @param course 태그를 만들 코스
 */
export function getCourseCardTags(course: Pick<CourseSummary, 'durationLabel' | 'concepts'>) {
  return [course.durationLabel, ...course.concepts]
    .filter((tag) => tag.trim().length > 0)
    .slice(0, MAX_COURSE_CARD_TAGS);
}

/**
 * YYYY-MM-DD 날짜를 카드 표시 형식(YYYY.MM.DD)으로 바꿉니다.
 * @param date 공개 확정일 (YYYY-MM-DD)
 * @returns 형식이 맞지 않으면 빈 문자열
 */
export function formatCourseDate(date: string) {
  const match = isoDatePattern.exec(date);
  return match ? `${match[1]}.${match[2]}.${match[3]}` : '';
}

/** 지역 표시 이름의 마지막 동 이름입니다 (예: 서울 성동구 성수동 → 성수동). */
export function getCourseNeighborhood(region: string) {
  return region.trim().split(/\s+/).at(-1) ?? '';
}

/**
 * 여러 페이지에서 받은 코스를 처음 나온 순서대로 합치고, 같은 코스는 한 번만 남깁니다.
 *
 * 페이지를 나눠 받는 사이에 코스가 추가·삭제되면 앞 페이지의 코스가 다음 페이지에 다시 올 수 있습니다.
 * @param courses 페이지 순서대로 이어 붙인 코스 목록
 */
export function uniqueCoursesById<T extends Pick<CourseSummary, 'id'>>(courses: readonly T[]): T[] {
  return Array.from(new Map(courses.map((course) => [course.id, course] as const)).values());
}
