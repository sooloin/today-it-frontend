import { describe, expect, it } from 'vitest';

import { getPlaceMapHref, getPlaceMapRouteState, getSelectedOriginHref } from './place-map';

const placeLocation = { latitude: 37.5445, longitude: 127.0557 };

describe('getPlaceMapHref', () => {
  it('장소 지도 진입 URL에 장소 좌표를 구조화해 전달한다', () => {
    expect(getPlaceMapHref('42', placeLocation, 'map')).toBe(
      '/places/42/map?destinationLatitude=37.5445&destinationLongitude=127.0557',
    );
  });

  it('길찾기 진입 URL에 장소 좌표와 기본 이동수단을 전달한다', () => {
    expect(getPlaceMapHref('42', placeLocation, 'directions')).toBe(
      '/places/42/directions?destinationLatitude=37.5445&destinationLongitude=127.0557&transport=walking',
    );
  });
});

describe('getPlaceMapRouteState', () => {
  it('URL에서 전달받은 도착 좌표가 장소 좌표와 일치하면 보존한다', () => {
    expect(
      getPlaceMapRouteState(
        {
          destinationLatitude: String(placeLocation.latitude),
          destinationLongitude: String(placeLocation.longitude),
        },
        placeLocation,
      ).destination,
    ).toEqual(placeLocation);
  });

  it('도착지는 장소 좌표로 고정하고 이동수단을 읽으며 출발지는 미지정으로 둔다', () => {
    expect(
      getPlaceMapRouteState(
        {
          destinationLatitude: '37.5',
          destinationLongitude: '127.1',
          transport: 'driving',
        },
        placeLocation,
      ),
    ).toEqual({
      destination: placeLocation,
      origin: null,
      transport: 'driving',
    });
  });

  it('GPS 좌표는 URL 상태에 포함하지 않고 출발지 미지정 상태를 유지한다', () => {
    expect(
      getPlaceMapRouteState(
        {
          destinationLatitude: String(placeLocation.latitude),
          destinationLongitude: String(placeLocation.longitude),
          transport: 'walking',
        },
        placeLocation,
      ),
    ).toEqual({ destination: placeLocation, origin: null, transport: 'walking' });
  });

  it('명시적으로 전달된 출발지 좌표는 URL 상태에서 보존한다', () => {
    expect(
      getPlaceMapRouteState(
        {
          destinationLatitude: String(placeLocation.latitude),
          destinationLongitude: String(placeLocation.longitude),
          originLatitude: '37.5665',
          originLongitude: '126.978',
        },
        placeLocation,
      ).origin,
    ).toEqual({ latitude: 37.5665, longitude: 126.978 });
  });

  it('URL의 잘못된 도착 좌표와 관계없이 장소 좌표를 사용하고 도보를 기본값으로 둔다', () => {
    expect(
      getPlaceMapRouteState(
        { destinationLatitude: '91', destinationLongitude: '127' },
        placeLocation,
      ),
    ).toEqual({ destination: placeLocation, origin: null, transport: 'walking' });
  });

  it('빈 출발지 좌표를 유효한 위치로 해석하지 않는다', () => {
    expect(
      getPlaceMapRouteState(
        {
          originLatitude: '',
          originLongitude: '',
        },
        placeLocation,
      ).origin,
    ).toBeNull();
  });

  it.each([
    { originLatitude: ['37.5', '37.6'], originLongitude: '127' },
    { originLatitude: '37.5', originLongitude: ['127', '128'] },
    { originLatitude: 'NaN', originLongitude: '127' },
    { originLatitude: '37.5', originLongitude: 'Infinity' },
    { originLatitude: '91', originLongitude: '127' },
    { originLatitude: '37.5', originLongitude: '181' },
    { originLatitude: '37.5' },
  ])('중복되거나 유효하지 않은 선택 좌표를 복원하지 않는다: %j', (params) => {
    expect(getPlaceMapRouteState(params, placeLocation).origin).toBeNull();
  });

  it('출발지를 선택한 URL도 장소 도착지와 도보 기본값을 유지한다', () => {
    expect(
      getPlaceMapRouteState(
        {
          originLatitude: '37.5665',
          originLongitude: '126.978',
          destinationLatitude: '35',
          destinationLongitude: '129',
          transport: 'invalid',
        },
        placeLocation,
      ),
    ).toEqual({
      destination: placeLocation,
      origin: { latitude: 37.5665, longitude: 126.978 },
      transport: 'walking',
    });
  });
});

describe('선택한 출발지 URL', () => {
  it('선택 좌표와 주소를 인코딩하고 목적지와 이동수단을 보존한다', () => {
    const href = getSelectedOriginHref(
      '42',
      { destination: placeLocation, origin: null, transport: 'walking' },
      { latitude: 37.57, longitude: 126.99, label: '서울 종로구 & 창덕궁길 50' },
    );
    const url = new URL(href, 'https://todayit.local');
    expect(url.pathname).toBe('/places/42/directions');
    expect(getPlaceMapRouteState(Object.fromEntries(url.searchParams), placeLocation)).toEqual({
      destination: placeLocation,
      transport: 'walking',
      origin: { latitude: 37.57, longitude: 126.99 },
      originLabel: '서울 종로구 & 창덕궁길 50',
    });
  });
  it('좌표 없는 주소와 중복/너무 긴 주소는 복원하지 않는다', () => {
    expect(
      getPlaceMapRouteState({ originLabel: '서울' }, placeLocation).originLabel,
    ).toBeUndefined();
    for (const label of [['서울', '부산'], 'a'.repeat(201), '  ']) {
      expect(
        getPlaceMapRouteState(
          { originLatitude: '37.5', originLongitude: '127', originLabel: label },
          placeLocation,
        ).originLabel,
      ).toBeUndefined();
    }
  });
});
