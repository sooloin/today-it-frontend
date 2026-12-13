import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { apiRequest } from './api-client';

/** 시/도 2자리와 시/군/구 3자리 코드 */
export interface PreferredRegionCode {
  sidoCode: string;
  sigunguCode: string;
}

export const preferredThemeSchema = z.enum([
  'QUIET',
  'ROMANTIC',
  'COZY',
  'EMOTIONAL',
  'LIVELY',
  'UNIQUE',
  'RELAXED',
  'LUXURIOUS',
  'RETRO',
  'NATURE_FRIENDLY',
]);

export type PreferredTheme = z.infer<typeof preferredThemeSchema>;

/** 보내지 않은 항목은 그대로 유지되고 빈 배열은 선택을 해제합니다. */
export interface MemberProfileUpdate {
  /** 최대 1개 */
  preferredRegions?: PreferredRegionCode[];
  preferredThemes?: PreferredTheme[];
}

/** 로그인한 회원의 프로필을 수정합니다. */
export async function updateMemberProfile(update: MemberProfileUpdate): Promise<void> {
  await apiRequest('/api/v1/members/me', { method: 'PATCH', body: update });
}

export const memberProfileSchema = z.object({
  memberId: z.string(),
  /** 일반 가입 회원의 이메일. 구글·카카오 회원은 `null`이고, 스펙상 필수 필드가 아닙니다. */
  email: z.string().nullable().optional(),
  nickname: z.string(),
  /** 기본 이미지를 쓰면 `null`입니다. */
  profileImage: z.string().nullable().optional(),
  preferredRegions: z.array(z.object({ sidoCode: z.string(), sigunguCode: z.string() })),
  /** 선호 테마 이름 목록 (예: 로맨틱). 코스 콘셉트와 같은 이름을 씁니다. */
  preferredThemes: z.array(z.string()),
  /** 회원 정보를 수정한 적이 없으면 `null`입니다. */
  updatedAt: z.string().nullable().optional(),
});

export type MemberProfile = z.infer<typeof memberProfileSchema>;

/** 로그인한 회원의 프로필(선호 지역·콘셉트 포함)을 조회합니다. */
export async function getMemberProfile({ signal }: { signal?: AbortSignal } = {}) {
  const data = await apiRequest<unknown>('/api/v1/members/me', { signal });
  return memberProfileSchema.parse(data);
}

/**
 * 회원 프로필 조회 쿼리입니다. 회원마다 값이 다르므로 키에 회원 ID를 넣습니다.
 * @param memberId 로그인한 회원 ID
 */
export function memberProfileQueryOptions(memberId: string) {
  return queryOptions({
    queryKey: ['members', 'me', memberId],
    queryFn: ({ signal }) => getMemberProfile({ signal }),
  });
}
