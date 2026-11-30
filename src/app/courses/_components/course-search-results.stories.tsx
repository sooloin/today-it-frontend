import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, screen, userEvent, within } from 'storybook/test';

import { regionOptionFixtures } from '@/features/region-filter';

import {
  type CourseFilterState,
  emptyCourseFilters,
  searchCourses,
} from '../_model/course-filters';
import { searchableCourses } from '../_model/courses.fixtures';
import { CourseSearchResults } from './course-search-results';

const suwonFilters: CourseFilterState = {
  regions: [{ regionId: '41', districtIds: ['110'] }],
  conceptIds: [],
  durationId: null,
};

const meta = {
  title: 'App/Courses/CourseSearchResults',
  component: CourseSearchResults,
  parameters: { layout: 'fullscreen' },
  args: {
    query: '',
    filters: suwonFilters,
    regions: regionOptionFixtures,
    sort: 'POPULAR',
    courses: searchCourses(searchableCourses, '', suwonFilters, 'POPULAR', regionOptionFixtures),
    isLoading: false,
    isError: false,
    onRetry: fn(),
    onSortChange: fn(),
    onSearch: fn(),
    onEditFilters: fn(),
    onCourseClick: fn(),
  },
} satisfies Meta<typeof CourseSearchResults>;

export default meta;
type Story = StoryObj<typeof meta>;

/** 필터 결과입니다. */
export const FilterResult: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { level: 1, name: '필터 검색 결과' })).toBeVisible();
    await expect(canvas.getByText('8개의 코스를 찾았어요')).toBeVisible();
    await expect(canvas.getByRole('button', { name: '맨 위로 이동' })).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: '수원시 필터 해제' })).toBeVisible();
    await expect(canvas.getAllByRole('listitem')).toHaveLength(8);

    await userEvent.click(canvas.getByRole('button', { name: '수원시 필터 해제' }));
    await expect(args.onSearch).toHaveBeenCalledWith('', emptyCourseFilters);

    await userEvent.click(canvas.getByRole('button', { name: '필터 초기화' }));
    await expect(args.onSearch).toHaveBeenLastCalledWith('', emptyCourseFilters);

    await userEvent.click(canvas.getByRole('button', { name: /선택한 필터/ }));
    await expect(canvas.queryByRole('button', { name: '수원시 필터 해제' })).toBeNull();
  },
};

/** [더 불러오기]로 8개씩 늘립니다. */
export const LoadMore: Story = {
  args: {
    filters: emptyCourseFilters,
    query: '서울',
    courses: searchCourses(searchableCourses, '서울', emptyCourseFilters, 'POPULAR'),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('12개의 코스를 찾았어요')).toBeVisible();
    const loadMore = canvas.getByRole('button', { name: /더 불러오기/ });
    await expect(loadMore).toHaveTextContent('8 / 12');
    await userEvent.click(loadMore);
    await expect(canvas.getAllByRole('listitem')).toHaveLength(12);
    await expect(canvas.queryByRole('button', { name: /더 불러오기/ })).toBeNull();
  },
};

/** 검색어 결과입니다. */
export const SearchResult: Story = {
  args: {
    query: '행궁동',
    filters: emptyCourseFilters,
    courses: searchCourses(searchableCourses, '행궁동', emptyCourseFilters, 'POPULAR'),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('heading', { level: 1, name: '‘행궁동’ 검색 결과' }),
    ).toBeVisible();
    await expect(canvas.queryByRole('button', { name: /선택한 필터/ })).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: '검색 초기화' }));
    await expect(args.onSearch).toHaveBeenCalledWith('', emptyCourseFilters);
    await userEvent.click(canvas.getByRole('button', { name: '수원화성 야경 코스 상세 보기' }));
    await expect(args.onCourseClick).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'suwon-hwaseong-night' }),
    );
  },
};

/** 검색어 + 필터 결과입니다. 선택한 필터는 접힌 채 시작합니다. */
export const SearchAndFilterResult: Story = {
  args: {
    query: '행궁동',
    filters: { ...suwonFilters, conceptIds: ['romantic'] },
    courses: searchCourses(
      searchableCourses,
      '행궁동',
      { ...suwonFilters, conceptIds: ['romantic'] },
      'POPULAR',
      regionOptionFixtures,
    ),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const accordion = canvas.getByRole('button', { name: /선택한 필터/ });
    await expect(accordion).toHaveAttribute('aria-expanded', 'false');
    await expect(accordion).toHaveTextContent('2');
    await userEvent.click(accordion);
    await expect(canvas.getByRole('button', { name: '로맨틱 필터 해제' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: '필터 초기화' }));
    await expect(args.onSearch).toHaveBeenCalledWith('행궁동', emptyCourseFilters);
  },
};

/** 정렬 변경입니다. */
export const SortChange: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('combobox', { name: '코스 정렬' }));
    await userEvent.click(await screen.findByRole('option', { name: '최신 등록순' }));
    await expect(args.onSortChange).toHaveBeenCalledWith('LATEST');
  },
};

/** 필터 결과 없음 상태입니다. */
export const FilterEmpty: Story = {
  args: { courses: [] },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('선택한 조건에 맞는 코스가 없어요')).toBeVisible();
    await expect(canvas.getByText('0개의 코스를 찾았어요')).toBeVisible();
    await expect(canvas.queryByRole('combobox', { name: '코스 정렬' })).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: '필터 수정' }));
    await expect(args.onEditFilters).toHaveBeenCalled();
    await userEvent.click(canvas.getByRole('button', { name: '필터 초기화' }));
    await expect(args.onSearch).toHaveBeenCalledWith('', emptyCourseFilters);
  },
};

/** 검색 결과 없음 상태입니다. 긴 검색어는 줄바꿈됩니다. */
export const SearchEmpty: Story = {
  args: {
    query:
      'ㄱㄴㄷㄻㅄ아주아주긴검색어아주아주긴검색어아주아주긴검색어아주아주긴검색어아주아주긴검색어',
    filters: emptyCourseFilters,
    courses: [],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('검색 결과가 없어요')).toBeVisible();
    await expect(canvas.getByRole('button', { name: '검색 초기화' })).toBeVisible();
    await expect(canvas.queryByRole('button', { name: '필터 수정' })).toBeNull();
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(canvasElement.clientWidth);
  },
};

/** 로딩 상태입니다. */
export const Loading: Story = {
  args: { isLoading: true, courses: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('코스를 찾고 있어요')).toBeVisible();
    await expect(
      canvasElement.querySelectorAll('[data-slot="course-list-item-skeleton"]'),
    ).toHaveLength(8);
  },
};

/** 오류 상태입니다. */
export const ErrorState: Story = {
  args: { isError: true, courses: [] },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('alert')).toHaveTextContent('코스를 불러오지 못했어요');
    await userEvent.click(canvas.getByRole('button', { name: '다시 시도' }));
    await expect(args.onRetry).toHaveBeenCalled();
  },
};
