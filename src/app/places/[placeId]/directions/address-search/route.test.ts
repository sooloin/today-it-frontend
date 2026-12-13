import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from './route';

const fetchMock = vi.fn<typeof fetch>();
const request = (query = '서울') =>
  new Request(
    `http://localhost/places/1/directions/address-search?query=${encodeURIComponent(query)}`,
  );

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('KAKAO_REST_API_KEY', 'test-server-key');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe('출발지 주소 검색 Route Handler', () => {
  it('잘못되거나 중복된 입력은 외부 요청 없이 거부한다', async () => {
    expect((await GET(request('서'))).status).toBe(400);
    expect((await GET(new Request('http://localhost?query=서울&query=부산'))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('서버 키가 없으면 안전한 오류 코드만 반환한다', async () => {
    vi.stubEnv('KAKAO_REST_API_KEY', '');
    const response = await GET(request());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ code: 'SEARCH_UNAVAILABLE' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('서버에서 주소 API만 호출하고 정규화 결과만 반환한다', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ documents: [{ address_name: '서울 종로구', x: '126.99', y: '37.57' }] }),
    );
    const response = await GET(request());
    const [url, options] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/v2/local/search/address.json?');
    expect(new URL(String(url)).searchParams.get('size')).toBe('5');
    expect(options).toMatchObject({
      headers: { Authorization: 'KakaoAK test-server-key' },
      cache: 'no-store',
    });
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({
      results: [{ label: '서울 종로구', latitude: 37.57, longitude: 126.99 }],
    });
  });

  it.each([401, 403, 429, 500])('외부 오류 %i의 본문과 키를 전달하지 않는다', async (status) => {
    fetchMock.mockResolvedValue(new Response('sensitive-upstream-body', { status }));
    const response = await GET(request());
    expect(response.status).toBe(status === 429 ? 429 : 502);
    expect(await response.json()).toEqual({ code: 'SEARCH_FAILED' });
  });

  it('네트워크 실패와 잘못된 응답을 안전하게 처리한다', async () => {
    fetchMock.mockRejectedValueOnce(new Error('private error'));
    expect((await GET(request())).status).toBe(502);
    fetchMock.mockResolvedValueOnce(Response.json({ invalid: true }));
    expect((await GET(request())).status).toBe(502);
  });
});
