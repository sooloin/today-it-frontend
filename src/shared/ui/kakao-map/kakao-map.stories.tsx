import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { KakaoMapStatus } from './kakao-map';

const meta = {
  title: 'Shared/UI/KakaoMap',
  component: KakaoMapStatus,
  parameters: { layout: 'centered' },
  args: { onRetry: fn() },
  decorators: [
    (Story) => (
      <div className="relative h-[320px] w-[640px] overflow-hidden rounded-lg bg-surface-subtle">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof KakaoMapStatus>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = {
  args: { status: 'loading' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('status')).toHaveTextContent('지도를 불러오는 중이에요.');
    await expect(canvas.queryByRole('button')).not.toBeInTheDocument();
  },
};

export const MissingKey: Story = {
  args: { status: 'missing-key' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('alert')).toHaveTextContent('지도 서비스 설정이 완료되면');
    await expect(canvas.queryByRole('button')).not.toBeInTheDocument();
  },
};

export const SdkError: Story = {
  args: { status: 'error' },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('alert')).toHaveTextContent('잠시 후 다시 시도해 주세요.');
    await userEvent.click(canvas.getByRole('button', { name: '다시 시도' }));
    await expect(args.onRetry).toHaveBeenCalledOnce();
  },
};
