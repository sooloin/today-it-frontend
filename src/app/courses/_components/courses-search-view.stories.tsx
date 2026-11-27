import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { getRouter } from '@storybook/nextjs-vite/navigation.mock';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { emptyCourseFilters } from '../_model/course-filters';
import { withCourseQueryClient } from './course-story-decorators';
import { CoursesSearchView } from './courses-search-view';

const meta = {
  title: 'App/Courses/CoursesSearchView',
  component: CoursesSearchView,
  parameters: { layout: 'fullscreen' },
  decorators: [withCourseQueryClient],
  args: {
    query: '',
    initialFilters: {
      regions: [{ regionId: '41', districtIds: ['110'] }],
      conceptIds: ['romantic', 'cozy'],
      durationId: 'BETWEEN_2H_4H',
    },
    sort: 'POPULAR',
    viewer: 'member',
  },
} satisfies Meta<typeof CoursesSearchView>;

export default meta;
type Story = StoryObj<typeof meta>;

/** URL 필터로 연 결과: 필터 바 개수, 선택한 필터 칩, 결과 카드가 맞게 보입니다. */
export const FilterResult: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('5개의 코스를 찾았어요')).toBeVisible();
    await expect(canvas.getByRole('button', { name: '지역 필터' })).toHaveTextContent('1');
    await expect(canvas.getByRole('button', { name: '콘셉트 필터' })).toHaveTextContent('2');
    await expect(canvas.getByRole('button', { name: '시간 필터' })).toHaveTextContent('1');
    for (const label of ['수원시', '로맨틱', '아늑함', '2~4시간']) {
      await expect(canvas.getByRole('button', { name: `${label} 필터 해제` })).toBeVisible();
    }
  },
};

/** 칩을 지우면 남은 조건으로 URL을 바꿉니다. */
export const RemoveChipNavigates: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: '2~4시간 필터 해제' }));
    await expect(getRouter().push).toHaveBeenLastCalledWith(
      '/courses?region=41&district=41%3A110&concept=romantic&concept=cozy',
    );
  },
};

/** 필터 탭을 눌러 팝업에서 바꾸고 [코스 보기]를 누르면 새 조건으로 이동합니다. */
export const EditFiltersInModal: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('5개의 코스를 찾았어요');
    await userEvent.click(canvas.getByRole('button', { name: '시간 필터' }));
    const modal = within(await screen.findByRole('dialog', { name: '코스 필터' }));
    await userEvent.click(modal.getByRole('button', { name: '소요 시간 전체' }));
    await userEvent.click(modal.getByRole('button', { name: '코스 보기' }));
    await expect(getRouter().push).toHaveBeenLastCalledWith(
      '/courses?region=41&district=41%3A110&concept=romantic&concept=cozy',
    );
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '코스 필터' })).toBeNull());
  },
};

/** 필터 결과 없음에서 [필터 수정]을 누르면 지역 탭이 열린 필터 팝업이 뜹니다. */
export const EmptyEditFilters: Story = {
  args: {
    initialFilters: { ...emptyCourseFilters, conceptIds: ['quiet'], durationId: 'UNDER_2H' },
    query: '행궁동',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: '필터 수정' }));
    const modal = within(await screen.findByRole('dialog', { name: '코스 필터' }));
    await expect(modal.getByRole('button', { name: '지역 필터' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(modal.getByText('2 / 6')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(canvas.getByRole('button', { name: '필터 수정' })).toHaveFocus());
    await expect(canvas.queryByRole('button', { name: '맨 위로 이동' })).toBeNull();
  },
};

/** 검색창을 누르면 자동완성이 열리고, 항목을 고르면 코스 상세로 갑니다. */
export const SuggestionSelect: Story = {
  args: { initialFilters: emptyCourseFilters, query: '성수' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('searchbox', { name: '검색어' }));
    const popup = within(await screen.findByRole('dialog', { name: '코스 검색 제안' }));
    await expect(await popup.findByText('성수 갤러리 데이')).toBeVisible();
    await expect(popup.getAllByText('서울 성동구 성수동 · 2~4시간')[0]).toBeVisible();
    await userEvent.click(popup.getByRole('button', { name: /성수 갤러리 데이/ }));
    await expect(getRouter().push).toHaveBeenLastCalledWith('/courses/seongsu-gallery-day');
  },
};

/** 자동완성에서 엔터를 누르면 지금 필터를 유지한 채 검색어로 이동합니다. */
export const SuggestionSubmit: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('5개의 코스를 찾았어요');
    await userEvent.click(canvas.getByRole('searchbox', { name: '검색어' }));
    const popup = within(await screen.findByRole('dialog', { name: '코스 검색 제안' }));
    await userEvent.type(popup.getByRole('searchbox'), '행궁동{Enter}');
    await expect(getRouter().push).toHaveBeenLastCalledWith(
      '/courses?q=%ED%96%89%EA%B6%81%EB%8F%99&region=41&district=41%3A110&concept=romantic&concept=cozy&duration=BETWEEN_2H_4H',
    );
  },
};

/** 검색어만 있던 결과에서 검색어를 비우고 엔터를 누르면 코스 홈으로 돌아갑니다. */
export const EmptySearchReturnsHome: Story = {
  args: { initialFilters: emptyCourseFilters, query: '성수' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('searchbox', { name: '검색어' }));
    const popup = within(await screen.findByRole('dialog', { name: '코스 검색 제안' }));
    await userEvent.clear(popup.getByRole('searchbox'));
    await expect(popup.getByRole('button', { name: '검색 실행' })).toBeEnabled();
    await userEvent.keyboard('{Enter}');
    await expect(getRouter().push).toHaveBeenLastCalledWith('/courses');
  },
};

/** 검색어와 필터가 함께 있을 때 빈 검색어로 돋보기를 누르면 검색어만 지우고 필터 결과로 갑니다. */
export const EmptySearchKeepsFilters: Story = {
  args: { query: '행궁동' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('searchbox', { name: '검색어' }));
    const popup = within(await screen.findByRole('dialog', { name: '코스 검색 제안' }));
    await userEvent.clear(popup.getByRole('searchbox'));
    await userEvent.click(popup.getByRole('button', { name: '검색 실행' }));
    await expect(getRouter().push).toHaveBeenLastCalledWith(
      '/courses?region=41&district=41%3A110&concept=romantic&concept=cozy&duration=BETWEEN_2H_4H',
    );
  },
};

/** 검색 전(적용된 검색어 없음)에는 빈 검색어로 검색할 수 없습니다. */
export const EmptySearchDisabledWithoutQuery: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('searchbox', { name: '검색어' }));
    const popup = within(await screen.findByRole('dialog', { name: '코스 검색 제안' }));
    await expect(popup.getByRole('button', { name: '검색 실행' })).toBeDisabled();
  },
};

/** 검색어가 맞는 코스가 없으면 자동완성에 안내 문구를 보입니다. */
export const SuggestionNoMatch: Story = {
  args: { initialFilters: emptyCourseFilters, query: '없는코스' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('searchbox', { name: '검색어' }));
    const popup = within(await screen.findByRole('dialog', { name: '코스 검색 제안' }));
    await expect(await popup.findByText('검색한 코스가 없어요.')).toBeVisible();
  },
};

/** 지역 목록을 받지 못하면 지역 필터 결과 대신 오류와 [다시 시도]를 보여 줍니다. */
export const RegionsError: Story = {
  parameters: { regions: 'error' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole('alert')).toHaveTextContent('코스를 불러오지 못했어요');
  },
};

/** 지역 목록을 받는 동안은 결과 대신 카드 스켈레톤을 보여 줍니다. */
export const RegionsLoading: Story = {
  parameters: { regions: 'loading' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('코스를 찾고 있어요')).toBeVisible();
  },
};
