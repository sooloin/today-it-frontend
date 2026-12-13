import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fireEvent, fn, userEvent, waitFor, within } from 'storybook/test';

import { OriginAddressSearch } from './origin-address-search';

const addresses = [
  { label: '서울 중구 세종대로 110', latitude: 37.566, longitude: 126.978 },
  { label: '서울 종로구 세종대로 175', latitude: 37.572, longitude: 126.976 },
];
const meta = {
  title: 'App/Places/OriginAddressSearch',
  component: OriginAddressSearch,
  args: { placeId: '1', onSelect: fn(), onCancel: fn() },
  decorators: [
    (Story) => (
      <div className="w-[392px] max-w-full p-16">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof OriginAddressSearch>;
export default meta;
type Story = StoryObj<typeof meta>;

export const KeyboardSelection: Story = {
  beforeEach: () => {
    const original = window.fetch;
    window.fetch = async () => Response.json({ results: addresses });
    return () => {
      window.fetch = original;
    };
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox');
    await expect(input).toHaveFocus();
    await userEvent.type(input, '서울{Enter}');
    await canvas.findAllByRole('option');
    await userEvent.keyboard('{ArrowUp}{Enter}');
    await expect(args.onSelect).toHaveBeenCalledWith(addresses[1]);
    await userEvent.keyboard('{Escape}');
    await expect(args.onCancel).toHaveBeenCalledOnce();
  },
};

export const FailureEmptyAndRetry: Story = {
  beforeEach: () => {
    const original = window.fetch;
    let requests = 0;
    window.fetch = async (url) => {
      requests += 1;
      if (requests === 1) return new Response(null, { status: 503 });
      const query = new URL(String(url), window.location.origin).searchParams.get('query');
      return Response.json({ results: query === '없음' ? [] : addresses });
    };
    return () => {
      window.fetch = original;
    };
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox');
    await userEvent.type(input, '서울{Enter}');
    await canvas.findByText('주소 검색을 준비 중입니다. 잠시 후 다시 시도해주세요.');
    await userEvent.click(canvas.getByRole('button', { name: '다시 시도' }));
    await waitFor(() => expect(canvas.getAllByRole('option')).toHaveLength(2));
    await userEvent.clear(input);
    await expect(canvas.queryByRole('listbox')).not.toBeInTheDocument();
    await expect(canvas.getByRole('status')).toHaveTextContent('주소를 2자 이상');
    await userEvent.type(input, '없음{Enter}');
    await canvas.findByText('검색 결과가 없습니다. 다른 주소를 입력해주세요.');
  },
};

export const StaleRequests: Story = {
  beforeEach: () => {
    const original = window.fetch;
    window.fetch = async (url) => {
      const query = new URL(String(url), window.location.origin).searchParams.get('query');
      if (query === '느림') await new Promise((resolve) => setTimeout(resolve, 800));
      return Response.json({
        results: query === '느림' ? [{ ...addresses[0], label: '이전 검색 결과' }] : addresses,
      });
    };
    return () => {
      window.fetch = original;
    };
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox');
    await userEvent.type(input, '느림');
    const status = canvas.getByRole('status');
    await expect(status).toHaveClass('sr-only');
    await expect(status).toHaveTextContent('Enter로 검색하거나 주소를 3자 이상 입력해주세요.');
    await userEvent.keyboard('{Enter}');
    await expect(status).toHaveTextContent('주소 검색 중');
    await new Promise((resolve) => setTimeout(resolve, 400));
    await userEvent.clear(input);
    await userEvent.type(input, '서울{Enter}');
    await canvas.findByRole('option', { name: addresses[0].label });
    await new Promise((resolve) => setTimeout(resolve, 850));
    await expect(canvas.queryByText('이전 검색 결과')).not.toBeInTheDocument();
    await expect(canvas.getAllByRole('option')).toHaveLength(2);
  },
};

export const KoreanComposition: Story = {
  beforeEach: () => {
    const original = window.fetch;
    window.fetch = async () => Response.json({ results: addresses });
    return () => {
      window.fetch = original;
    };
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox');
    fireEvent.compositionStart(input);
    await userEvent.type(input, '서울시');
    await new Promise((resolve) => setTimeout(resolve, 700));
    await expect(canvas.queryByRole('listbox')).not.toBeInTheDocument();
    const container = input.parentElement!.parentElement!;
    const bubbled = fn();
    container.addEventListener('keydown', bubbled);
    fireEvent.keyDown(input, { key: 'Escape', bubbles: true, isComposing: false });
    container.removeEventListener('keydown', bubbled);
    await expect(bubbled).toHaveBeenCalledOnce();
    await expect(args.onCancel).not.toHaveBeenCalled();
    fireEvent.compositionEnd(input);
    await canvas.findByRole('option', { name: addresses[0].label });
    fireEvent.keyDown(input, { key: 'Escape', bubbles: true, isComposing: true });
    await expect(args.onCancel).not.toHaveBeenCalled();
    await userEvent.click(canvas.getByRole('option', { name: addresses[0].label }));
    await expect(args.onSelect).toHaveBeenCalledWith(addresses[0]);
    fireEvent.keyDown(input, { key: 'Escape', bubbles: true, isComposing: false });
    await expect(args.onCancel).toHaveBeenCalledOnce();
  },
};

export const AutoSearchAndSessionCache: Story = {
  beforeEach: () => {
    const original = window.fetch;
    window.fetch = fn(async () => Response.json({ results: addresses }));
    return () => {
      window.fetch = original;
    };
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox');
    await userEvent.type(input, '서울');
    await new Promise((resolve) => setTimeout(resolve, 650));
    await expect(window.fetch).not.toHaveBeenCalled();
    await expect(canvas.getByRole('status')).toHaveTextContent('Enter로 검색하거나');
    await userEvent.type(input, '  종로구');
    await canvas.findByRole('option', { name: addresses[0].label });
    await expect(window.fetch).toHaveBeenCalledOnce();
    await expect(String((window.fetch as ReturnType<typeof fn>).mock.calls[0][0])).toContain(
      new URLSearchParams({ query: '서울 종로구' }).toString(),
    );
    await userEvent.clear(input);
    await expect(canvas.queryByRole('listbox')).not.toBeInTheDocument();
    await userEvent.type(input, '서울 종로구{Enter}');
    await canvas.findByRole('option', { name: addresses[0].label });
    await new Promise((resolve) => setTimeout(resolve, 650));
    await expect(window.fetch).toHaveBeenCalledOnce();
    await userEvent.type(input, ' 새주소');
    await expect(canvas.queryByRole('listbox')).not.toBeInTheDocument();
  },
};

export const ReturnToFailedQuery: Story = {
  beforeEach: () => {
    const original = window.fetch;
    let attempts = 0;
    window.fetch = fn(async (url: RequestInfo | URL) => {
      const query = new URL(String(url), window.location.origin).searchParams.get('query');
      if (query === '강남역') await new Promise((resolve) => setTimeout(resolve, 800));
      if (++attempts === 1) return new Response(null, { status: 503 });
      return Response.json({ results: addresses });
    });
    return () => {
      window.fetch = original;
    };
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox');
    await userEvent.type(input, '서울역{Enter}');
    const message = '주소 검색을 준비 중입니다. 잠시 후 다시 시도해주세요.';
    await canvas.findByText(message);
    await userEvent.clear(input);
    await userEvent.type(input, '강남역{Enter}');
    await expect(canvas.getByRole('status')).toHaveTextContent('주소 검색 중');
    await userEvent.clear(input);
    await userEvent.type(input, '서울역');
    await canvas.findByText(message);
    await expect(window.fetch).toHaveBeenCalledTimes(2);
    await userEvent.click(canvas.getByRole('button', { name: '다시 시도' }));
    await canvas.findByRole('option', { name: addresses[0].label });
    await expect(window.fetch).toHaveBeenCalledTimes(3);
  },
};
