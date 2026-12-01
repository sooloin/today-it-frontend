import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from './api-client';
import { unscrapPlace } from './places';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('DELETE API 요청', () => {
  it('스크랩 해제 요청에 DELETE 메서드와 정규화된 URL을 사용한다', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.test/');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ success: true, data: null })));

    await expect(unscrapPlace(42)).resolves.toBeUndefined();

    expect(fetch).toHaveBeenCalledWith(
      'https://api.test/api/v1/places/42/scrap',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it('응답 envelope 오류를 ApiError로 변환한다', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.test');
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json(
            { success: false, code: 'PLACE_NOT_SCRAPPED', message: '이미 해제된 장소입니다.' },
            { status: 409 },
          ),
        ),
    );

    const request = unscrapPlace(42);

    await expect(request).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
      code: 'PLACE_NOT_SCRAPPED',
      message: '이미 해제된 장소입니다.',
    });
    await expect(request).rejects.toBeInstanceOf(ApiError);
  });
});
