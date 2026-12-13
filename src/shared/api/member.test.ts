import { describe, expect, it } from 'vitest';

import { memberProfileSchema } from './member';

const profile = {
  memberId: '123e4567-e89b-12d3-a456-426614174000',
  email: 'test@example.com',
  nickname: '테스트회원',
  profileImage: null,
  preferredRegions: [{ sidoCode: '11', sigunguCode: '110' }],
  preferredThemes: ['조용함', '로맨틱'],
  updatedAt: '2026-11-09T04:00:00',
};

describe('회원 프로필 응답', () => {
  it('선호 테마를 이름으로 받는다', () => {
    expect(memberProfileSchema.parse(profile).preferredThemes).toEqual(['조용함', '로맨틱']);
  });

  it('소셜 회원의 이메일 null을 받는다', () => {
    expect(memberProfileSchema.parse({ ...profile, email: null }).email).toBeNull();
  });

  it('필수가 아닌 이메일·프로필 이미지·수정일이 빠져도 받는다', () => {
    const required = {
      memberId: profile.memberId,
      nickname: profile.nickname,
      preferredRegions: profile.preferredRegions,
      preferredThemes: profile.preferredThemes,
    };

    expect(memberProfileSchema.safeParse(required).success).toBe(true);
  });
});
