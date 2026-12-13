import { beforeEach, describe, expect, it, vi } from 'vitest';

interface FakeScript {
  async: boolean;
  dataset: Record<string, string>;
  src: string;
  addEventListener: (type: string, listener: () => void, options?: { once?: boolean }) => void;
  remove: () => void;
  emit: (type: string) => void;
}

describe('loadKakaoMapsSdk', () => {
  let script: FakeScript | null;
  let appendCount: number;
  let removeCount: number;
  let maps: { load: (callback: () => void) => void } | undefined;

  beforeEach(() => {
    vi.resetModules();
    script = null;
    appendCount = 0;
    removeCount = 0;
    const remove = () => {
      removeCount += 1;
      script = null;
    };
    maps = undefined;

    const fakeDocument = {
      querySelector: vi.fn(() => script as unknown as HTMLScriptElement | null),
      createElement: vi.fn(() => {
        const listeners = new Map<string, () => void>();
        return {
          async: false,
          dataset: {},
          src: '',
          addEventListener: (type: string, listener: () => void) => {
            listeners.set(type, listener);
          },
          remove,
          emit: (type: string) => listeners.get(type)?.(),
        } satisfies FakeScript;
      }),
      head: {
        append: (element: FakeScript) => {
          appendCount += 1;
          script = element;
        },
      },
    };
    const fakeWindow = {
      get kakao() {
        return maps ? { maps } : undefined;
      },
    };

    vi.stubGlobal('document', fakeDocument as unknown as Document);
    vi.stubGlobal('window', fakeWindow as unknown as Window);
  });

  it('동시에 요청해도 SDK 스크립트를 한 번만 추가한다', async () => {
    const { loadKakaoMapsSdk } = await import('./kakao-map-sdk');

    const firstRequest = loadKakaoMapsSdk('public-test-key');
    const secondRequest = loadKakaoMapsSdk('public-test-key');

    expect(appendCount).toBe(1);
    expect(script?.src).toBe(
      'https://dapi.kakao.com/v2/maps/sdk.js?appkey=public-test-key&autoload=false',
    );
    expect(script?.async).toBe(true);

    maps = { load: (callback) => callback() };
    script?.emit('load');
    await expect(Promise.all([firstRequest, secondRequest])).resolves.toHaveLength(2);
  });

  it('SDK 스크립트 실패 후 정리하고 다시 불러올 수 있다', async () => {
    const { loadKakaoMapsSdk } = await import('./kakao-map-sdk');
    const firstRequest = loadKakaoMapsSdk('public-test-key');

    script?.emit('error');
    await expect(firstRequest).rejects.toThrow('카카오 지도 SDK를 불러오지 못했습니다.');
    expect(removeCount).toBe(1);

    maps = undefined;
    const retryRequest = loadKakaoMapsSdk('public-test-key');
    expect(appendCount).toBe(2);
    maps = { load: (callback) => callback() };
    script?.emit('load');

    await expect(retryRequest).resolves.toMatchObject({ load: expect.any(Function) });
  });
});
