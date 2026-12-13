import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError, likePlace, scrapPlace, unscrapPlace } from '@/shared/api';

import { filterPlaceMenus, getNextPhoto, mapPlaceDetail, placeDetailFixture } from './place-detail';

describe('장소 상세 매핑', () => {
  it('좌표 객체를 화면 모델에 보존하고 위치 표시용 주소를 유지한다', () => {
    const response = {
      placeId: 42,
      name: '블루엘리펀트',
      category: 'CAFE_DESSERT',
      address: '서울특별시 성동구 연무장길 53',
      location: { latitude: 37.5445, longitude: 127.0557 },
      description: null,
      openingHours: [],
      images: [],
      averageStayMinutes: 60,
      liked: false,
      scrapped: false,
      visitorInfo: {},
    } satisfies Parameters<typeof mapPlaceDetail>[0];

    const place = mapPlaceDetail(response);

    expect(place.location).toEqual({ latitude: 37.5445, longitude: 127.0557 });
    expect(place.address).toBe('서울특별시 성동구 연무장길 53');
  });
});

describe('장소 메뉴 분류', () => {
  it('전체 메뉴의 원래 순서를 유지한다', () => {
    expect(filterPlaceMenus(placeDetailFixture.menus, '전체')).toEqual(placeDetailFixture.menus);
  });
  it('커피와 디저트를 분류하고 원본을 변경하지 않는다', () => {
    expect(filterPlaceMenus(placeDetailFixture.menus, '커피').map((menu) => menu.id)).toEqual([
      'americano',
      'latte',
      'cold-brew',
    ]);
    expect(filterPlaceMenus(placeDetailFixture.menus, '디저트').map((menu) => menu.id)).toEqual([
      'croissant',
      'tiramisu',
    ]);
    expect(placeDetailFixture.menus).toHaveLength(6);
  });
  it('메뉴가 없으면 빈 결과를 반환한다', () => {
    expect(filterPlaceMenus([], '음료')).toEqual([]);
  });
});

describe('장소 사진 이동', () => {
  it('처음과 마지막 사진에서 순환한다', () => {
    expect(getNextPhoto(0, -1, 12)).toBe(11);
    expect(getNextPhoto(11, 1, 12)).toBe(0);
  });
  it('사진 한 장 또는 사진 없음에서 범위를 벗어나지 않는다', () => {
    expect(getNextPhoto(0, 1, 1)).toBe(0);
    expect(getNextPhoto(0, -1, 0)).toBe(0);
  });
});

describe('장소 스크랩 / 좋아요 API', () => {
  const originalBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

  afterEach(() => {
    process.env.NEXT_PUBLIC_API_BASE_URL = originalBaseUrl;
    vi.restoreAllMocks();
  });

  it('scrapPlace는 POST /api/v1/places/{placeId}/scrap을 호출한다', async () => {
    process.env.NEXT_PUBLIC_API_BASE_URL = 'https://today-it.store';
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ success: true, data: null }), { status: 201 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await scrapPlace(42);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://today-it.store/api/v1/places/42/scrap',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('unscrapPlace는 DELETE /api/v1/places/{placeId}/scrap을 호출하고 실패 시 ApiError를 던진다', async () => {
    process.env.NEXT_PUBLIC_API_BASE_URL = 'https://today-it.store';
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: null }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ success: false, code: 'UNAUTHORIZED', message: '인증 필요' }),
          {
            status: 401,
          },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    await unscrapPlace(42);
    expect(fetchMock).toHaveBeenCalledWith('https://today-it.store/api/v1/places/42/scrap', {
      method: 'DELETE',
    });

    await expect(unscrapPlace(42)).rejects.toBeInstanceOf(ApiError);
  });

  it('likePlace는 POST /api/v1/places/{placeId}/like를 호출한다', async () => {
    process.env.NEXT_PUBLIC_API_BASE_URL = 'https://today-it.store';
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ success: true, data: null }), { status: 201 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await likePlace(42);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://today-it.store/api/v1/places/42/like',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});
