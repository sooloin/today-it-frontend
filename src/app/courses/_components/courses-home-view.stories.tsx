import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';

import { LoginModalHost } from '@/app/_components/login-modal-host';
import { useLoginModalStore } from '@/app/_model/login-modal-store';
import { ApiError, type MemberProfile } from '@/shared/api';
import { Footer } from '@/shared/ui';

import { popularCourses, recommendedCourses } from '../_model/courses.fixtures';
import { CourseHomeErrorState } from './course-home-error-state';
import { CourseHomeLoadingView } from './course-home-loading-view';
import { type CourseHomeStoryParameters, withCourseQueryClient } from './course-story-decorators';
import { CoursesHomeView } from './courses-home-view';

const meta = {
  title: 'App/Courses/CoursesHomeView',
  component: CoursesHomeView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => {
      useLoginModalStore.setState({ isOpen: false });
      return (
        <div className="flex min-h-screen flex-col">
          <Story />
          <Footer
            contactHref="mailto:contact@example.com"
            privacyHref="/privacy"
            termsHref="/terms"
          />
          <LoginModalHost />
        </div>
      );
    },
    withCourseQueryClient,
  ],
  args: { viewer: 'member', likeRequest: fn(() => Promise.resolve()) },
} satisfies Meta<typeof CoursesHomeView>;

export default meta;
type Story = StoryObj<typeof meta>;

/** 취향을 설정한 회원: 추천 코스로 시작하고 인기 코스로 바꿀 수 있습니다. */
export const Member: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const region = canvas.getByRole('group', { name: '당신을 위한 추천 코스' });

    await expect(within(region).getByText('1 / 12')).toBeInTheDocument();
    await userEvent.click(within(region).getByRole('button', { name: '다음' }));
    await expect(within(region).getByText('2 / 12')).toBeInTheDocument();
    await userEvent.click(within(region).getByRole('button', { name: '이전' }));
    await userEvent.click(within(region).getByRole('button', { name: '이전' }));
    await expect(within(region).getByText('12 / 12')).toBeInTheDocument();

    await userEvent.click(canvas.getByRole('combobox', { name: /코스 정렬 바꾸기/ }));
    await userEvent.click(await screen.findByRole('option', { name: '지금 인기있는 코스' }));
    await waitFor(() =>
      expect(canvas.getByRole('group', { name: '지금 인기있는 코스' })).toBeInTheDocument(),
    );
    await expect(canvas.getByText('1 / 12')).toBeInTheDocument();
  },
};

/** 비회원: 로그인 안내와 인기 코스를 보고, 좋아요를 누르면 로그인 모달이 열립니다. */
export const Guest: Story = {
  args: { viewer: 'guest' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getByText('로그인하면 취향에 맞는 코스를 추천해 드려요'),
    ).toBeInTheDocument();
    await expect(canvas.getByRole('heading', { name: '지금 인기있는 코스' })).toBeInTheDocument();
    await expect(canvas.queryByRole('combobox')).not.toBeInTheDocument();

    const firstPopular = popularCourses[0];
    await userEvent.click(
      canvas.getByRole('button', { name: new RegExp(`${firstPopular?.title} 좋아요`) }),
    );
    await waitFor(() => expect(useLoginModalStore.getState().isOpen).toBe(true));
  },
};

/** 취향 미설정 회원: 취향 설정 안내 바를 보고 인기 코스를 추천 섹션에서 봅니다. */
export const MemberWithoutPreference: Story = {
  args: { viewer: 'member-without-preference' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getByText('아직 취향 정보가 없어 인기 코스를 보여드려요'),
    ).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: '취향 설정' })).toBeInTheDocument();
    await expect(
      canvas.getByRole('link', { name: popularCourses[0]?.title ?? '' }),
    ).toBeInTheDocument();
  },
};

/** 좋아요 API는 숫자 코스 ID를 받으므로 좋아요 스토리는 숫자 ID로 바꾼 임시 코스를 씁니다. */
const numericRecommendedCourses = recommendedCourses.map((course, index) => ({
  ...course,
  id: String(index + 1),
}));
const likeStoryParameters = {
  courseHome: { recommended: numericRecommendedCourses } satisfies CourseHomeStoryParameters,
};

function getLikeButton(canvasElement: HTMLElement, title: string | undefined, count: number) {
  return within(canvasElement).getByRole('button', { name: `${title} 좋아요 ${count}개` });
}

/** 회원이 좋아요를 누르면 바로 채워지고 개수가 늘며, 이미 누른 코스는 다시 요청하지 않습니다. */
export const MemberLike: Story = {
  parameters: likeStoryParameters,
  play: async ({ args, canvasElement }) => {
    const first = recommendedCourses[0];
    const likeCount = first?.likeCount ?? 0;

    await userEvent.click(getLikeButton(canvasElement, first?.title, likeCount));
    await waitFor(() =>
      expect(getLikeButton(canvasElement, first?.title, likeCount + 1)).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    );
    await expect(args.likeRequest).toHaveBeenCalledWith(1);

    await userEvent.click(getLikeButton(canvasElement, first?.title, likeCount + 1));
    await expect(args.likeRequest).toHaveBeenCalledTimes(1);
  },
};

/** 서버가 좋아요했다고 알려 준 코스는 채운 하트로 시작하고, 눌러도 다시 요청하지 않습니다. */
export const MemberLikedFromServer: Story = {
  parameters: {
    courseHome: {
      recommended: numericRecommendedCourses.map((course, index) =>
        index === 0 ? { ...course, liked: true } : course,
      ),
    } satisfies CourseHomeStoryParameters,
  },
  play: async ({ args, canvasElement }) => {
    const first = recommendedCourses[0];
    const likeCount = first?.likeCount ?? 0;
    const likeButton = getLikeButton(canvasElement, first?.title, likeCount);

    await expect(likeButton).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(likeButton);
    await expect(args.likeRequest).not.toHaveBeenCalled();
    await expect(getLikeButton(canvasElement, first?.title, likeCount)).toBeInTheDocument();
  },
};

/** 서버가 이미 좋아요한 코스라고 응답하면 좋아요 상태는 두고 개수만 되돌립니다. */
export const MemberLikeAlreadyLiked: Story = {
  parameters: likeStoryParameters,
  args: {
    likeRequest: fn(() =>
      Promise.reject(new ApiError(409, 'COURSE_ALREADY_LIKED', '이미 좋아요를 누른 코스')),
    ),
  },
  play: async ({ args, canvasElement }) => {
    const first = recommendedCourses[0];
    const likeCount = first?.likeCount ?? 0;

    await userEvent.click(getLikeButton(canvasElement, first?.title, likeCount));
    await waitFor(() => expect(args.likeRequest).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(getLikeButton(canvasElement, first?.title, likeCount)).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    );
  },
};

/** 좋아요 요청이 실패하면 상태와 개수를 되돌리고 안내합니다. */
export const MemberLikeFailure: Story = {
  parameters: likeStoryParameters,
  args: {
    likeRequest: fn(() => Promise.reject(new ApiError(500, undefined, '서버 오류'))),
  },
  play: async ({ canvasElement }) => {
    const first = recommendedCourses[0];
    const likeCount = first?.likeCount ?? 0;

    await userEvent.click(getLikeButton(canvasElement, first?.title, likeCount));
    await expect(
      await screen.findByText('좋아요 처리에 실패했어요. 다시 시도해 주세요.'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(getLikeButton(canvasElement, first?.title, likeCount)).toHaveAttribute(
        'aria-pressed',
        'false',
      ),
    );
  },
};

/** 목록을 불러오는 동안 제목은 유지하고 캐러셀 자리에 스켈레톤을 보여 줍니다. */
export const CoursesLoading: Story = {
  parameters: { courseHome: { recommended: 'loading' } satisfies CourseHomeStoryParameters },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole('status')).toHaveTextContent('코스를 불러오고 있어요.');
    await expect(canvas.getByRole('combobox', { name: /코스 정렬 바꾸기/ })).toBeInTheDocument();
  },
};

/** 목록을 불러오지 못하면 섹션 안에서 다시 시도를 안내합니다. */
export const CoursesError: Story = {
  parameters: { courseHome: { recommended: 'error' } satisfies CourseHomeStoryParameters },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(await canvas.findByRole('alert')).toHaveTextContent('코스를 불러오지 못했어요');
    await expect(canvas.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  },
};

/** 보여 줄 코스가 없으면 빈 상태를 안내합니다. */
export const CoursesEmpty: Story = {
  parameters: { courseHome: { recommended: [] } satisfies CourseHomeStoryParameters },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('아직 보여드릴 코스가 없어요'),
    ).toBeInTheDocument();
  },
};

const sessionMember = {
  memberId: 'story-member',
  nickname: '오늘잇',
  coupleConnected: false,
  roles: ['USER'],
};

const storyProfile: MemberProfile = {
  memberId: sessionMember.memberId,
  email: 'story@example.com',
  nickname: sessionMember.nickname,
  profileImage: null,
  preferredRegions: [{ sidoCode: '11', sigunguCode: '200' }],
  preferredThemes: ['COZY'],
  updatedAt: null,
};

function withSessionMember() {
  localStorage.setItem('member', JSON.stringify(sessionMember));
  return () => localStorage.removeItem('member');
}

/** 취향을 설정한 회원 세션이면 헤더에 닉네임이 보이고 추천 코스로 시작합니다. */
export const SessionMember: Story = {
  args: { viewer: undefined },
  parameters: {
    courseHome: {
      sessionMemberId: sessionMember.memberId,
      profile: storyProfile,
    } satisfies CourseHomeStoryParameters,
  },
  beforeEach: withSessionMember,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await waitFor(() =>
      expect(canvas.getByRole('group', { name: '프로필: 오늘잇' })).toBeInTheDocument(),
    );
    await expect(
      await canvas.findByRole('combobox', { name: /코스 정렬 바꾸기/ }),
    ).toBeInTheDocument();
    await expect(
      canvas.queryByText('로그인하면 취향에 맞는 코스를 추천해 드려요'),
    ).not.toBeInTheDocument();
    await expect(
      canvas.queryByText('아직 취향 정보가 없어 인기 코스를 보여드려요'),
    ).not.toBeInTheDocument();
  },
};

/** 회원 프로필에 선호 지역·콘셉트가 없으면 취향 설정 안내와 인기 코스를 봅니다. */
export const SessionMemberWithoutPreference: Story = {
  args: { viewer: undefined },
  parameters: {
    courseHome: {
      sessionMemberId: sessionMember.memberId,
      profile: { ...storyProfile, preferredRegions: [], preferredThemes: [] },
    } satisfies CourseHomeStoryParameters,
  },
  beforeEach: withSessionMember,
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText('아직 취향 정보가 없어 인기 코스를 보여드려요'),
    ).toBeInTheDocument();
  },
};

/** 회원 프로필을 받는 동안에는 코스 홈 로딩 화면을 보여 줍니다. */
export const SessionMemberProfileLoading: Story = {
  args: { viewer: undefined },
  parameters: {
    courseHome: {
      sessionMemberId: sessionMember.memberId,
      profile: 'loading',
    } satisfies CourseHomeStoryParameters,
  },
  beforeEach: withSessionMember,
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByRole('status')).toHaveTextContent(
      '코스를 불러오고 있어요.',
    );
  },
};

/** 회원 프로필을 받지 못하면 화면 전체에서 다시 시도를 안내합니다. */
export const SessionMemberProfileError: Story = {
  args: { viewer: undefined },
  parameters: {
    courseHome: {
      sessionMemberId: sessionMember.memberId,
      profile: 'error',
    } satisfies CourseHomeStoryParameters,
  },
  beforeEach: withSessionMember,
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByRole('alert')).toHaveTextContent(
      '코스를 불러오지 못했어요',
    );
  },
};

/** 로그인 세션이 없으면 로그인 버튼과 비회원 안내를 봅니다. */
export const SessionGuest: Story = {
  args: { viewer: undefined },
  beforeEach: () => {
    localStorage.removeItem('member');
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole('button', { name: '로그인' })).toBeInTheDocument();
    await expect(
      canvas.getByText('로그인하면 취향에 맞는 코스를 추천해 드려요'),
    ).toBeInTheDocument();
  },
};

export const Loading: Story = {
  render: () => <CourseHomeLoadingView viewer="member" />,
};

export const ErrorState: Story = {
  render: () => <CourseHomeErrorState onRetry={fn()} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole('alert')).toHaveTextContent('코스를 불러오지 못했어요');
    await expect(canvas.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  },
};
