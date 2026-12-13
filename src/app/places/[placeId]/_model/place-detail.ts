import type { PlaceDetailResponse } from '@/shared/api';

import { placeConcepts } from '../../_model/place-filters';

export const menuCategories = ['전체', '커피', '음료', '디저트'] as const;
export type MenuCategory = (typeof menuCategories)[number];

export interface PlaceMenu {
  id: string;
  name: string;
  price: number;
  category: Exclude<MenuCategory, '전체'>;
  signature?: boolean;
  imageSrc?: string;
}

export interface PlaceDetail {
  id: string;
  name: string;
  category: string;
  address: string;
  description: string;
  photoCount: number;
  photos?: string[];
  location: { latitude: number; longitude: number };
  hours: string | null;
  phone: string | null;
  amenities: ('parking' | 'pets' | 'walk-in' | 'indoor')[];
  visitorInfo?: { label: string; value: string }[];
  menus: PlaceMenu[];
  courses: {
    id: string;
    name: string;
    region: string;
    tags: string[];
    date: string;
    likes: number;
    imageSrc?: string;
  }[];
}

/** 장소 상세 화면 개발 및 검수용 기본 모의 데이터 */
export const placeDetailFixture: PlaceDetail = {
  id: 'blue-elephant-seongsu',
  name: '블루엘리펀트 스페이스 성수',
  category: '전시/박물관',
  address: '서울특별시 성동구 연무장길 53',
  description:
    '성수동 연무장길에 있는 약 1,000평 규모의 체험형 플래그십 스토어예요. 스피어 미디어아트와 루프탑, 3층 카페까지 한 공간에서 즐길 수 있어요.',
  photoCount: 12,
  location: { latitude: 37.5445, longitude: 127.0557 },
  hours: '매일 10:00 ~ 22:00',
  phone: '1644-2624',
  amenities: ['parking', 'pets', 'walk-in', 'indoor'],
  menus: [
    { id: 'americano', name: '아메리카노', price: 4500, category: '커피', signature: true },
    { id: 'latte', name: '카페라떼', price: 5000, category: '커피' },
    { id: 'cold-brew', name: '콜드브루', price: 5500, category: '커피', signature: true },
    { id: 'lemonade', name: '레몬에이드', price: 6000, category: '음료' },
    { id: 'croissant', name: '크루아상', price: 5000, category: '디저트' },
    { id: 'tiramisu', name: '티라미슈', price: 7500, category: '디저트' },
  ],
  courses: Array.from({ length: 5 }, (_, index) => ({
    id: `seongsu-course-${index + 1}`,
    name: '성수 감성 데이트 코스',
    region: '성수',
    tags: ['3시간', '감성'],
    date: '2026.10.12',
    likes: 128,
  })),
};

/**
 * 선택한 메뉴 분류에 해당하는 장소 메뉴 목록을 반환한다.
 *
 * `category`가 `'전체'`이면 원본 메뉴 목록을 그대로 반환한다.
 *
 * @param menus 전체 장소 메뉴 목록
 * @param category 필터링할 메뉴 분류
 * @returns 선택한 분류에 속하는 메뉴 목록
 */
export function filterPlaceMenus(menus: readonly PlaceMenu[], category: MenuCategory) {
  return category === '전체' ? menus : menus.filter((menu) => menu.category === category);
}

/** 실제 이미지 경로를 포함한 장소 상세 화면 검수용 모의 데이터 */
export const placeDetailWithImagesFixture: PlaceDetail = {
  ...placeDetailFixture,
  photos: ['/images/place-detail/hero.png'],
  menus: placeDetailFixture.menus.map((menu) => ({
    ...menu,
    imageSrc: `/images/place-detail/${menu.id}.png`,
  })),
  courses: placeDetailFixture.courses.map((course, index) => ({
    ...course,
    ...(index < 4 ? { imageSrc: `/images/place-detail/course-${index + 1}.png` } : {}),
  })),
};

/**
 * 현재 사진 인덱스를 기준으로 이전 또는 다음 사진 인덱스를 순환 계산한다.
 *
 * 전체 사진 수 `total`이 0 이하이면 `0`을 반환한다.
 *
 * @param current 현재 표시 중인 사진의 0 기반 인덱스
 * @param direction 이동 방향 (이전: `-1` / 다음: `1`)
 * @param total 전체 사진 개수
 * @returns 계산된 다음 사진 인덱스
 */
export function getNextPhoto(current: number, direction: -1 | 1, total: number) {
  return total > 0 ? (current + direction + total) % total : 0;
}

/**
 * 장소 상세 API 응답을 화면 렌더링용 `PlaceDetail` 모델로 변환한다.
 *
 * 카테고리 코드는 `placeConcepts`에 일치하는 라벨로 치환하고, 영업시간과 방문객 안내 정보를 화면 표시 형식에 맞게 가공한다.
 *
 * @param place 백엔드 장소 상세 응답 객체
 * @returns 화면에서 사용하는 `PlaceDetail` 객체
 */
export function mapPlaceDetail(place: PlaceDetailResponse): PlaceDetail {
  const timeLabel = (value: string) => (value.split('T')[1] ?? value).slice(0, 5);
  const hours = place.openingHours.map((entry) => {
    const time =
      entry.startAt && entry.endAt ? `${timeLabel(entry.startAt)} ~ ${timeLabel(entry.endAt)}` : '';
    const breakTime =
      entry.breakStartAt && entry.breakEndAt
        ? `휴게시간 ${timeLabel(entry.breakStartAt)} ~ ${timeLabel(entry.breakEndAt)}`
        : '';
    return [entry.openDate.split('T')[0], time, breakTime].filter(Boolean).join(' / ');
  });

  return {
    id: String(place.placeId),
    name: place.name,
    category:
      placeConcepts.find((concept) => concept.apiCategory === place.category)?.label ??
      place.category,
    address: place.address,
    description: place.description ?? '',
    photoCount: place.images.length,
    photos: place.images,
    location: {
      latitude: place.location.latitude,
      longitude: place.location.longitude,
    },
    hours: hours.filter(Boolean).join(' / ') || null,
    phone: null,
    amenities: [],
    visitorInfo: Object.entries(place.visitorInfo).flatMap(([label, value]) =>
      value ? [{ label, value }] : [],
    ),
    menus: [],
    courses: [],
  };
}
