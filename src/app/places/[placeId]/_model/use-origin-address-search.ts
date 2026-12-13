'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  normalizeOriginAddressQuery,
  ORIGIN_ADDRESS_AUTO_SEARCH_DELAY_MS,
  ORIGIN_ADDRESS_AUTO_SEARCH_MIN_LENGTH,
  type OriginAddress,
  originAddressQuerySchema,
  originAddressResultsSchema,
} from './origin-address';

type SearchState = {
  query: string;
  status: 'loading' | 'ready' | 'error';
  results: OriginAddress[];
  message: string;
};

const IDLE_STATE: SearchState = { query: '', status: 'ready', results: [], message: '' };

/**
 * 출발지 주소 검색 입력을 디바운스 자동 검색 / 수동 제출 / 메모리 캐시 / 요청 취소와 함께 관리하는 훅이다.
 *
 * 공백 정규화 검색어가 3자 이상이면 600ms 디바운스 후 자동 조회하고, 2자 이상이면 `submit` / `retry`로 즉시 조회한다.
 * 검색어가 유효하지 않거나 한글 조합 입력 중(`composing`)이면 `'idle'` 상태를 반환하며, `placeId`가 바뀌면 캐시와 검색 상태를 초기화한다.
 *
 * @param placeId 주소 검색 요청 경로에 포함할 장소 식별자
 * @param input 사용자가 입력한 출발지 주소 검색어
 * @param composing IME 조합 입력 진행 여부
 * @returns 정규화된 검색어 / 검색 상태 / 결과 목록 / 오류 문구 / 즉시 검색 및 재시도 함수를 포함한 객체
 */
export function useOriginAddressSearch(placeId: string, input: string, composing: boolean) {
  const query = normalizeOriginAddressQuery(input);
  const valid = originAddressQuerySchema.safeParse(query).success && !composing;
  const [state, setState] = useState<SearchState>(IDLE_STATE);
  const cache = useRef(new Map<string, OriginAddress[]>());
  const lastFailure = useRef<SearchState | null>(null);
  const request = useRef<{ query: string; controller: AbortController } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousPlaceId = useRef(placeId);

  const search = useCallback(
    async (nextQuery: string) => {
      if (!originAddressQuerySchema.safeParse(nextQuery).success) return;
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;

      if (cache.current.has(nextQuery)) {
        setState({
          query: nextQuery,
          status: 'ready',
          results: cache.current.get(nextQuery) ?? [],
          message: '',
        });
        return;
      }
      if (request.current?.query === nextQuery) return;

      request.current?.controller.abort();
      const controller = new AbortController();
      request.current = { query: nextQuery, controller };
      setState({ query: nextQuery, status: 'loading', results: [], message: '' });

      let message = '주소를 검색하지 못했습니다. 다시 시도해주세요.';
      try {
        const response = await fetch(
          `/places/${encodeURIComponent(placeId)}/directions/address-search?${new URLSearchParams({ query: nextQuery })}`,
          { signal: controller.signal },
        );
        if (controller.signal.aborted || request.current?.controller !== controller) return;
        if (!response.ok) {
          message =
            response.status === 503
              ? '주소 검색을 준비 중입니다. 잠시 후 다시 시도해주세요.'
              : response.status === 429
                ? '검색 요청이 많습니다. 잠시 후 다시 시도해주세요.'
                : '주소를 검색하지 못했습니다. 다시 시도해주세요.';
          throw new Error();
        }

        const { results } = originAddressResultsSchema.parse(await response.json());
        if (controller.signal.aborted || request.current?.controller !== controller) return;

        cache.current.set(nextQuery, results);
        lastFailure.current = null;
        setState({ query: nextQuery, status: 'ready', results, message: '' });
      } catch {
        if (controller.signal.aborted || request.current?.controller !== controller) return;
        const failure: SearchState = {
          query: nextQuery,
          status: 'error',
          results: [],
          message,
        };
        lastFailure.current = failure;
        setState(failure);
      } finally {
        if (request.current?.controller === controller) request.current = null;
      }
    },
    [placeId],
  );

  useEffect(() => {
    if (previousPlaceId.current !== placeId) {
      previousPlaceId.current = placeId;
      cache.current.clear();
      lastFailure.current = null;
      setState(IDLE_STATE);
    }

    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
      request.current?.controller.abort();
      request.current = null;
    };
  }, [placeId]);

  useEffect(() => {
    if (request.current && (!valid || request.current.query !== query)) {
      request.current.controller.abort();
      request.current = null;
    }
    // 실패한 동일 검색어는 자동 재요청하지 않고 수동 재시도만 허용한다.
    if (!valid) return;
    if (lastFailure.current?.query === query) {
      setState(lastFailure.current);
      return;
    }

    if (cache.current.has(query)) {
      setState({
        query,
        status: 'ready',
        results: cache.current.get(query) ?? [],
        message: '',
      });
      return;
    }
    if (query.length < ORIGIN_ADDRESS_AUTO_SEARCH_MIN_LENGTH) return;

    timer.current = setTimeout(() => {
      timer.current = null;
      void search(query);
    }, ORIGIN_ADDRESS_AUTO_SEARCH_DELAY_MS);

    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [query, search, valid]);

  const submit = useCallback(() => {
    if (!composing) void search(query);
  }, [composing, query, search]);

  const current = state.query === query ? state : null;
  const pendingStatus = query.length < ORIGIN_ADDRESS_AUTO_SEARCH_MIN_LENGTH ? 'idle' : 'loading';

  return {
    query,
    status: !valid ? 'idle' : (current?.status ?? pendingStatus),
    results: current?.results ?? [],
    message: current?.status === 'error' ? current.message : '',
    submit,
    retry: submit,
  };
}
