'use client';

import { useEffect } from 'react';

interface InfinitePagesState {
  hasNextPage: boolean;
  isFetching: boolean;
  isFetchNextPageError: boolean;
  fetchNextPage: () => Promise<unknown>;
}

/**
 * 조건이 맞는 동안 다음 페이지를 이어서 받습니다.
 *
 * - 다음 페이지 요청이 실패하면 멈추고, 이미 받은 페이지는 그대로 둡니다. 다시 받으려면 `fetchNextPage`를 직접 부릅니다.
 * - 새로고침 중에 다음 페이지를 요청하면 진행 중인 새로고침이 취소되므로 요청이 없을 때만 받습니다.
 * @param query `useInfiniteQuery` 결과
 * @param enabled 다음 페이지를 더 받아야 하는지 여부
 */
export function useFetchRemainingPages(query: InfinitePagesState, enabled: boolean) {
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = query;
  const shouldFetch = enabled && hasNextPage && !isFetching && !isFetchNextPageError;

  useEffect(() => {
    if (shouldFetch) void fetchNextPage();
  }, [shouldFetch, fetchNextPage]);
}
