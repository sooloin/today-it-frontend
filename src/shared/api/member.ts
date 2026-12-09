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
  email: z.string(),
  nickname: z.string(),
  profileImage: z.string().nullable(),
  preferredRegions: z.array(z.object({ sidoCode: z.string(), sigunguCode: z.string() })),
  preferredThemes: z.array(preferredThemeSchema),
  updatedAt: z.string().nullable(),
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
