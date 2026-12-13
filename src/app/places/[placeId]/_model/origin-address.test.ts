import { describe, expect, it } from 'vitest';

import { mapOriginAddressResults, originAddressQuerySchema } from './origin-address';

const document = { address_name: '서울 종로구 와룡동 1', x: '126.991', y: '37.579' };

describe('출발지 주소 검색', () => {
  it('2~100자 주소만 허용하고 앞뒤 공백을 제거한다', () => {
    expect(originAddressQuerySchema.parse('  서울  ')).toBe('서울');
    for (const query of ['', ' ', '서', 'a'.repeat(101)]) {
      expect(originAddressQuerySchema.safeParse(query).success).toBe(false);
    }
  });

  it('도로명을 우선 표시하고 x는 경도, y는 위도로 변환한다', () => {
    expect(
      mapOriginAddressResults({
        documents: [{ ...document, road_address: { address_name: '서울 종로구 창덕궁길 50' } }],
      }),
    ).toEqual([{ label: '서울 종로구 창덕궁길 50', latitude: 37.579, longitude: 126.991 }]);
  });

  it('도로명이 없으면 지번 주소를 사용하고 중복 주소는 제거한다', () => {
    expect(
      mapOriginAddressResults({ documents: [document, { ...document, road_address: null }] }),
    ).toHaveLength(1);
    expect(mapOriginAddressResults({ documents: [document] })[0].label).toBe(document.address_name);
  });

  it('빈 결과를 구분하고 잘못된 좌표를 결과로 노출하지 않는다', () => {
    expect(mapOriginAddressResults({ documents: [] })).toEqual([]);
    expect(
      mapOriginAddressResults({
        documents: [
          null,
          { ...document, x: '' },
          { ...document, y: 'NaN' },
          { ...document, x: '181' },
        ],
      }),
    ).toEqual([]);
    expect(() => mapOriginAddressResults({ error: 'invalid' })).toThrow();
  });

  it('최대 5개만 반환한다', () => {
    expect(
      mapOriginAddressResults({
        documents: Array.from({ length: 8 }, (_, i) => ({
          ...document,
          address_name: `서울 ${i}`,
        })),
      }),
    ).toHaveLength(5);
  });
});
