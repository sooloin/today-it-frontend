import type { Decorator } from '@storybook/nextjs-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';

import { regionFixtures } from '@/features/region-filter';
import { regionQueryOptions } from '@/shared/api';

/**
 * 코스 스토리용 QueryClient입니다. 지역 API 대신 스토리용 지역 목록을 미리 넣어 둡니다.
 * `parameters.regions`에 `'loading'`이나 `'error'`를 넣으면 지역 목록 로딩·실패 상태를 만듭니다.
 */
export const withCourseQueryClient: Decorator = (Story, context) => (
  <CourseStoryQueryClient regionsState={context.parameters.regions as RegionsState}>
    <Story />
  </CourseStoryQueryClient>
);

type RegionsState = 'loading' | 'error' | undefined;

function CourseStoryQueryClient({
  regionsState,
  children,
}: {
  regionsState: RegionsState;
  children: ReactNode;
}) {
  const [client] = useState(() => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    if (regionsState === 'loading') {
      queryClient.setQueryDefaults(regionQueryOptions.queryKey, {
        queryFn: () => new Promise(() => {}),
      });
    } else if (regionsState === 'error') {
      queryClient.setQueryDefaults(regionQueryOptions.queryKey, {
        queryFn: () => Promise.reject(new Error('지역 목록 실패')),
      });
    } else {
      queryClient.setQueryData(regionQueryOptions.queryKey, regionFixtures);
    }
    return queryClient;
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
