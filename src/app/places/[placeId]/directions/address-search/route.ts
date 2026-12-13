import { mapOriginAddressResults, originAddressQuerySchema } from '../../_model/origin-address';

/**
 * 캐시를 비활성화한 주소 검색 오류 JSON 응답을 생성한다.
 *
 * @param status HTTP 오류 상태 코드
 * @param code 응답 본문에 포함할 오류 코드 문자열
 * @returns `Cache-Control: no-store` 헤더가 설정된 JSON `Response`
 */
function failure(status: number, code: string) {
  return Response.json({ code }, { status, headers: { 'Cache-Control': 'no-store' } });
}

/**
 * 출발지 주소 검색 요청을 카카오 로컬 주소 검색 API로 프록시해 결과를 반환하는 GET 라우트 핸들러다.
 *
 * 단일 `query` 파라미터를 공백 정규화한 뒤 길이(2~100자)가 유효하지 않으면 400, `KAKAO_REST_API_KEY`가 없으면 503을 반환하며, 업스트림 오류나 타임아웃(8초) 시 429 또는 502로 응답한다.
 *
 * @param request `query` 검색어를 쿼리 파라미터로 담은 HTTP 요청 객체
 * @returns 정규화 및 중복 제거된 주소 검색 결과(최대 5개) 또는 오류 코드를 담은 `Cache-Control: no-store` JSON `Response`
 */
export async function GET(request: Request) {
  const queries = new URL(request.url).searchParams.getAll('query');
  const query = originAddressQuerySchema.safeParse(queries.length === 1 ? queries[0] : undefined);
  if (!query.success) return failure(400, 'INVALID_QUERY');

  const key = process.env.KAKAO_REST_API_KEY;
  if (!key) return failure(503, 'SEARCH_UNAVAILABLE');

  try {
    const url = new URL('https://dapi.kakao.com/v2/local/search/address.json');
    url.searchParams.set('query', query.data);
    url.searchParams.set('size', '5');
    const response = await fetch(url, {
      headers: { Authorization: `KakaoAK ${key}` },
      cache: 'no-store',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]),
    });
    if (!response.ok) {
      return failure(response.status === 429 ? 429 : 502, 'SEARCH_FAILED');
    }
    const results = mapOriginAddressResults(await response.json());
    return Response.json({ results }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return failure(502, 'SEARCH_FAILED');
  }
}
