type QueryValue = string | number | boolean;

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  /** 쿼리 문자열로 전달할 값 (`apiRequest`에서 인코딩 처리). 배열은 같은 키를 반복합니다. */
  query?: Record<string, QueryValue | readonly QueryValue[]>;
  /** JSON으로 전송할 본문 */
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * 서버가 `success: false`로 응답했거나 응답 형식이 올바르지 않을 때 던지는 오류이다.
 * 네트워크 오류처럼 응답 자체를 받지 못한 경우는 `fetch`의 오류가 그대로 전달된다.
 */
export class ApiError extends Error {
  readonly status: number;
  /** 서버가 내려준 오류 코드 (응답 본문에 없으면 `undefined`) */
  readonly code: string | undefined;
  /** 서버가 내려준 응답 본문 (`failureCount` 등 오류별 추가 필드 조회용) */
  readonly body: Record<string, unknown> | undefined;

  constructor(
    status: number,
    code: string | undefined,
    message: string,
    body?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/** 상태 코드와 서버 오류 코드(생략하면 상태 코드만)가 일치하는 `ApiError`인지 확인한다. */
export function isApiError(error: unknown, status: number, code?: string): error is ApiError {
  return (
    error instanceof ApiError &&
    error.status === status &&
    (code === undefined || error.code === code)
  );
}

type ApiEnvelope = Record<string, unknown> & {
  success?: boolean;
  data?: unknown;
  code?: string;
  message?: string;
};

async function readEnvelope(response: Response): Promise<ApiEnvelope | undefined> {
  try {
    const parsed: unknown = await response.json();

    return typeof parsed === 'object' && parsed !== null ? (parsed as ApiEnvelope) : undefined;
  } catch {
    return undefined;
  }
}

function buildUrl(path: string, query?: Record<string, QueryValue | readonly QueryValue[]>) {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

  if (!baseUrl) {
    throw new Error('API 서버 주소가 설정되지 않았습니다.');
  }

  const url = `${baseUrl.replace(/\/$/, '')}${path}`;

  if (!query) {
    return url;
  }

  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      params.append(key, String(item));
    }
  }

  const search = params.toString();

  return search ? `${url}?${search}` : url;
}

/**
 * `{ success, data }` 형태의 JSON API를 호출하고 `data`를 반환한다.
 * 서버 주소는 `NEXT_PUBLIC_API_BASE_URL` 환경변수를 따르며, `path`는 `/api/...`로 시작한다.
 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { method = 'GET', query, body, signal } = options;
  // 서버 컴포넌트에서도 호출하므로 브라우저에서만 토큰을 읽습니다.
  const accessToken =
    typeof window === 'undefined' ? null : window.localStorage.getItem('accessToken');

  const headers = {
    ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
  };

  const response = await fetch(buildUrl(path, query), {
    method,
    headers: Object.keys(headers).length > 0 ? headers : undefined,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });
  const envelope = await readEnvelope(response);

  if (!response.ok || envelope?.success !== true) {
    throw new ApiError(
      response.status,
      envelope?.code,
      envelope?.message ?? `요청이 실패했습니다. (${response.status})`,
      envelope,
    );
  }

  return envelope.data as T;
}
