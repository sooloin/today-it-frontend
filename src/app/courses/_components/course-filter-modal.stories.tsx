import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';

import { regionOptionFixtures } from '@/features/region-filter';

import { emptyCourseFilters } from '../_model/course-filters';
import { CourseFilterModal } from './course-filter-modal';

const meta = {
  title: 'App/Courses/CourseFilterModal',
  component: CourseFilterModal,
  parameters: { layout: 'fullscreen' },
  args: {
    initialFilters: emptyCourseFilters,
    initialTab: 'region',
    query: '',
    regions: regionOptionFixtures,
    onClose: fn(),
    onSubmit: fn(),
  },
} satisfies Meta<typeof CourseFilterModal>;

export default meta;
type Story = StoryObj<typeof meta>;

const dialog = () => screen.findByRole('dialog', { name: '코스 필터' });

/** 선택 전에는 시/도를 펼치지 않고, 필터가 없으면 [코스 보기]를 막습니다. */
export const BeforeSelection: Story = {
  args: { query: '성수' },
  play: async () => {
    const modal = within(await dialog());
    await expect(modal.getByText('시/도를 먼저 선택해주세요')).toBeInTheDocument();
    await expect(
      modal.getByText('하위 지역이 있는 시/군/구를 선택하면 보여요'),
    ).toBeInTheDocument();
    await expect(modal.queryByRole('checkbox', { name: '전체' })).toBeNull();
    await expect(modal.getByText('0 / 6')).toBeInTheDocument();
    await expect(modal.getByRole('button', { name: '코스 보기' })).toBeDisabled();
    await userEvent.click(modal.getByRole('button', { name: '서울' }));
    await expect(modal.getByRole('button', { name: '서울' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await userEvent.click(modal.getByRole('checkbox', { name: '종로구' }));
    await expect(modal.getByRole('button', { name: '코스 보기' })).toBeEnabled();
  },
};

/** 고른 지역이 있으면 그 시/도를 펼쳐 엽니다. */
export const OpensSelectedRegion: Story = {
  args: {
    initialFilters: { ...emptyCourseFilters, regions: [{ regionId: '41', districtIds: ['110'] }] },
  },
  play: async () => {
    const modal = within(await dialog());
    await expect(modal.getByRole('button', { name: '경기' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await expect(modal.getByRole('checkbox', { name: '수원시' })).toBeInTheDocument();
  },
};

/** 시/도 전체를 고르면 "경기 전체" 칩이 생깁니다. */
export const RegionWhole: Story = {
  play: async () => {
    const modal = within(await dialog());
    await userEvent.click(modal.getByRole('button', { name: '경기' }));
    await userEvent.click(modal.getByRole('checkbox', { name: '전체' }));
    await expect(modal.getByRole('button', { name: '경기 전체 필터 해제' })).toBeInTheDocument();
    await expect(modal.getByText('1 / 6')).toBeInTheDocument();
    await expect(modal.getByRole('button', { name: '지역 필터' })).toHaveTextContent('1');
  },
};

/** 시/군/구는 최대 3개까지 고릅니다. */
export const RegionDistrictLimit: Story = {
  play: async () => {
    const modal = within(await dialog());
    await userEvent.click(modal.getByRole('button', { name: '서울' }));
    for (const name of ['종로구', '중구', '용산구']) {
      await userEvent.click(modal.getByRole('checkbox', { name }));
    }
    await expect(modal.getByRole('checkbox', { name: '성동구' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await expect(modal.getByRole('checkbox', { name: '전체' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await expect(modal.getByText('3 / 6')).toBeInTheDocument();
  },
};

/** 세부 지역이 있는 시/군/구는 3열에서 고릅니다. */
export const RegionDetail: Story = {
  play: async () => {
    const modal = within(await dialog());
    await expect(
      modal.getByText('하위 지역이 있는 시/군/구를 선택하면 보여요'),
    ).toBeInTheDocument();
    await userEvent.click(modal.getByRole('button', { name: '경기' }));
    await userEvent.click(modal.getByRole('button', { name: /수원시.*하위 지역/ }));
    await userEvent.click(modal.getByRole('checkbox', { name: '팔달구' }));
    await expect(
      modal.getByRole('button', { name: '수원시 팔달구 필터 해제' }),
    ).toBeInTheDocument();
  },
};

/** 콘셉트는 최대 2개까지 고릅니다. */
export const ConceptLimit: Story = {
  args: { initialTab: 'concept' },
  play: async () => {
    const modal = within(await dialog());
    await expect(modal.getByText('최대 2개 선택')).toBeInTheDocument();
    await userEvent.click(modal.getByRole('button', { name: '로맨틱 콘셉트 선택' }));
    await userEvent.click(modal.getByRole('button', { name: '아늑함 콘셉트 선택' }));
    await expect(modal.getByRole('button', { name: '조용함 콘셉트 선택' })).toBeDisabled();
    await userEvent.click(modal.getByRole('button', { name: '로맨틱 필터 해제' }));
    await expect(modal.getByRole('button', { name: '조용함 콘셉트 선택' })).toBeEnabled();
    await expect(modal.getByText('1 / 6')).toBeInTheDocument();
  },
};

/** 시간은 하나만 고릅니다. [전체]는 해제입니다. */
export const DurationSingle: Story = {
  args: { initialTab: 'duration' },
  play: async () => {
    const modal = within(await dialog());
    await expect(modal.getByRole('button', { name: '소요 시간 전체' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(modal.getByRole('button', { name: '2시간 이하 선택' }));
    await userEvent.click(modal.getByRole('button', { name: '2~4시간 선택' }));
    await expect(modal.getByRole('button', { name: '2시간 이하 선택' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(modal.getByRole('button', { name: '2~4시간 필터 해제' })).toBeInTheDocument();
    await userEvent.click(modal.getByRole('button', { name: '소요 시간 전체' }));
    await expect(modal.queryByRole('button', { name: '2~4시간 필터 해제' })).toBeNull();
  },
};

/** 필터 6개를 모두 고르고 [코스 보기]를 누릅니다. */
export const MaxFiltersAndSubmit: Story = {
  args: {
    initialTab: 'concept',
    query: '행궁동',
    initialFilters: {
      regions: [{ regionId: '11', districtIds: ['110', '140', '200'] }],
      conceptIds: ['romantic'],
      durationId: 'OVER_4H',
    },
  },
  play: async ({ args }) => {
    const modal = within(await dialog());
    await userEvent.click(modal.getByRole('button', { name: '아늑함 콘셉트 선택' }));
    await expect(modal.getByText('6 / 6')).toBeInTheDocument();
    await expect(modal.getByRole('button', { name: '조용함 콘셉트 선택' })).toBeDisabled();
    await userEvent.click(modal.getByRole('button', { name: '코스 보기' }));
    await expect(args.onSubmit).toHaveBeenCalledWith('행궁동', {
      regions: [{ regionId: '11', districtIds: ['110', '140', '200'] }],
      conceptIds: ['romantic', 'cozy'],
      durationId: 'OVER_4H',
    });
  },
};

/** [선택 초기화]는 팝업 안 선택만 비웁니다. */
export const ResetSelection: Story = {
  args: {
    initialFilters: { ...emptyCourseFilters, conceptIds: ['romantic'] },
    initialTab: 'concept',
    query: '성수',
  },
  play: async ({ args }) => {
    const modal = within(await dialog());
    await userEvent.click(modal.getByRole('button', { name: '선택 초기화' }));
    await expect(modal.getByText('0 / 6')).toBeInTheDocument();
    await expect(modal.getByRole('button', { name: '코스 보기' })).toBeDisabled();
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};

/** 다른 탭은 패널을 바꾸고, 활성 탭을 다시 누르면 닫습니다. */
export const TabSwitchAndClose: Story = {
  play: async ({ args }) => {
    const modal = within(await dialog());
    await userEvent.click(modal.getByRole('button', { name: '시간 필터' }));
    await expect(modal.getByText('선택한 시간대의 코스만 보여요')).toBeInTheDocument();
    await userEvent.click(modal.getByRole('button', { name: '시간 필터' }));
    await expect(args.onClose).toHaveBeenCalledWith('duration');
  },
};

/** Esc로 닫습니다. */
export const EscapeCloses: Story = {
  play: async ({ args }) => {
    await dialog();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(args.onClose).toHaveBeenCalled());
  },
};

/** 지역 목록을 받는 중에는 [코스 보기]를 막습니다. */
export const RegionsLoading: Story = {
  args: {
    regions: [],
    regionsReady: false,
    query: '성수',
    regionNotice: <p role="status">지역 정보를 불러오고 있어요.</p>,
  },
  play: async () => {
    const modal = within(await dialog());
    await expect(modal.getByText('지역 정보 확인 중')).toBeInTheDocument();
    await expect(modal.getByRole('button', { name: '코스 보기' })).toBeDisabled();
  },
};
