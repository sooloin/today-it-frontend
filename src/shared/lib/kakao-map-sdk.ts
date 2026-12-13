export interface KakaoMapPosition {
  latitude: number;
  longitude: number;
}

export interface KakaoMapInstance {
  setCenter(position: KakaoMapLatLng): void;
  setLevel(level: number, options?: { animate?: boolean }): void;
  getLevel(): number;
  getCenter?(): KakaoMapLatLng;
  panBy?(dx: number, dy: number): void;
  setBounds?(
    bounds: KakaoMapBounds,
    paddingTop?: number,
    paddingRight?: number,
    paddingBottom?: number,
    paddingLeft?: number,
  ): void;
}

export interface KakaoMapMarker {
  setMap(map: KakaoMapInstance | null): void;
}

export interface KakaoMapCustomOverlay {
  setMap(map: KakaoMapInstance | null): void;
}

export interface KakaoMapPolyline {
  setMap(map: KakaoMapInstance | null): void;
}

export interface KakaoMapBounds {
  extend(position: KakaoMapLatLng): void;
}

export interface KakaoMapLatLng {
  readonly latitude: number;
  readonly longitude: number;
  getLat?(): number;
  getLng?(): number;
}

export interface KakaoMapsApi {
  LatLng: new (latitude: number, longitude: number) => KakaoMapLatLng;
  LatLngBounds?: new () => KakaoMapBounds;
  Map: new (
    container: HTMLElement,
    options: { center: KakaoMapLatLng; level: number },
  ) => KakaoMapInstance;
  Marker: new (options: {
    map: KakaoMapInstance;
    position: KakaoMapLatLng;
    title?: string;
  }) => KakaoMapMarker;
  Polyline?: new (options: {
    map: KakaoMapInstance;
    path: KakaoMapLatLng[];
    strokeWeight: number;
    strokeColor: string;
    strokeOpacity: number;
    strokeStyle: 'solid' | 'dashed';
    zIndex?: number;
  }) => KakaoMapPolyline;
  CustomOverlay?: new (options: {
    map: KakaoMapInstance;
    position: KakaoMapLatLng;
    content: HTMLElement | string;
    yAnchor?: number;
  }) => KakaoMapCustomOverlay;
  event?: {
    addListener(
      target: KakaoMapInstance,
      eventName: 'zoom_changed' | 'dragend',
      callback: () => void,
    ): void;
    removeListener?(
      target: KakaoMapInstance,
      eventName: 'zoom_changed' | 'dragend',
      callback: () => void,
    ): void;
  };
  load(callback: () => void): void;
}

interface KakaoMapsWindow extends Window {
  kakao?: { maps?: KakaoMapsApi };
}

let sdkPromise: Promise<KakaoMapsApi> | null = null;

/**
 * 전역 `window`에 등록된 카카오 지도 `maps` API 객체를 조회한다.
 *
 * @returns 로드된 `kakao.maps` 객체 또는 미로드 시 `undefined`
 */
function getMapsApi() {
  return (window as KakaoMapsWindow).kakao?.maps;
}

/**
 * `kakao.maps.load` 완료를 기다린 뒤 초기화된 카카오 지도 API 객체를 반환한다.
 * 전역 `kakao.maps` 객체를 찾을 수 없으면 에러로 거부한다.
 *
 * @returns 초기화가 완료된 `KakaoMapsApi` Promise
 */
function waitForMapsApi() {
  return new Promise<KakaoMapsApi>((resolve, reject) => {
    const maps = getMapsApi();
    if (!maps) {
      reject(new Error('카카오 지도 SDK를 사용할 수 없습니다.'));
      return;
    }

    maps.load(() => resolve(maps));
  });
}

/**
 * 카카오 지도 JavaScript SDK를 비동기로 로드하고 초기화된 API 객체를 반환한다.
 *
 * 진행 중이거나 완료된 로드 요청이 있으면 같은 Promise를 재사용한다.
 * `appKey`가 비어 있으면 즉시 에러로 거부하고, 스크립트 로드 / 초기화에 실패하면 연결된 스크립트 요소와 캐시된 Promise를 정리한 뒤 에러를 전파한다.
 *
 * @param appKey 카카오 지도 JavaScript 앱 키
 * @returns 초기화가 완료된 `KakaoMapsApi` Promise
 */
export function loadKakaoMapsSdk(appKey: string): Promise<KakaoMapsApi> {
  if (!appKey) {
    return Promise.reject(new Error('카카오 지도 앱 키가 설정되지 않았습니다.'));
  }

  if (sdkPromise) return sdkPromise;

  let sdkScript: HTMLScriptElement | null = null;

  sdkPromise = new Promise<void>((resolve, reject) => {
    if (getMapsApi()) {
      resolve();
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>('script[src*="/maps/sdk.js"]');
    const script = existingScript ?? document.createElement('script');
    sdkScript = script;

    const handleLoad = () => {
      script.dataset.loaded = 'true';
      resolve();
    };
    const handleError = () => {
      reject(new Error('카카오 지도 SDK를 불러오지 못했습니다.'));
    };

    script.addEventListener('load', handleLoad, { once: true });
    script.addEventListener('error', handleError, { once: true });

    if (!existingScript) {
      script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(appKey)}&autoload=false`;
      script.async = true;
      script.dataset.kakaoMapSdk = 'true';
      document.head.append(script);
    } else if (script.dataset.loaded === 'true') {
      handleLoad();
    }
  })
    .then(waitForMapsApi)
    .catch((error: unknown) => {
      sdkScript?.remove();
      sdkPromise = null;
      throw error;
    });

  return sdkPromise;
}
