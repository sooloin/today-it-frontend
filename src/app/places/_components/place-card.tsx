'use client';

import Image from 'next/image';
import Link from 'next/link';
import { type MouseEvent, type MouseEventHandler, useRef, useState } from 'react';

import { useLoginModalStore } from '@/app/_model/login-modal-store';
import { useSessionStore } from '@/app/_model/session-store';
import { isApiError, likePlace } from '@/shared/api';
import { cn } from '@/shared/lib';
import { Icon, Tag } from '@/shared/ui';

import type { PlaceSummary } from '../_model/place';

const compactCount = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
const count = new Intl.NumberFormat('en-US');

export type PlaceCardSize = 'md' | 'lg';

export interface PlaceCardProps {
  place: PlaceSummary;
  eager?: boolean;
  size?: PlaceCardSize;
  liked?: boolean;
  /** 비회원이 좋아요를 누를 때 실행할 로그인 안내 핸들러 */
  onLikeClick: MouseEventHandler<HTMLButtonElement>;
}

/**
 * 장소 사진과 기본 정보를 보여주고 상세 이동과 좋아요 기능을 제공하는 PlaceCard 컴포넌트입니다.
 *
 * 카드 본문을 누르면 장소 상세로 이동하며, 좋아요 버튼을 누르면 회원은 좋아요 API를 호출하고 비회원은 `onLikeClick`을 호출합니다.
 */
export function PlaceCard({
  place,
  eager = false,
  size = 'md',
  liked,
  onLikeClick,
}: PlaceCardProps) {
  const member = useSessionStore((state) => state.member);
  const openLogin = useLoginModalStore((state) => state.openLogin);
  const [localLiked, setLocalLiked] = useState(false);
  const [isLikePending, setIsLikePending] = useState(false);
  const [likeError, setLikeError] = useState<string>();
  const likePendingRef = useRef(false);
  const imageSrc = place.imageSrc;
  const isLiked = liked ?? (localLiked || place.liked || false);
  const displayedLikeCount = (place.likeCount ?? 0) + Number(localLiked && !place.liked);
  const likeClassName =
    'relative z-10 inline-flex cursor-pointer items-center gap-4 rounded-full bg-surface-default py-8 pr-12 pl-10 text-caption-c1 text-text-secondary shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-border-active focus-visible:ring-offset-2';
  const likeContent = (
    <>
      <Icon
        name={isLiked ? 'favorite-filled' : 'favorite'}
        size={20}
        tone="inherit"
        className={isLiked ? 'text-icon-liked' : 'text-icon-default'}
      />
      {place.likeCount !== undefined ? (
        <span aria-hidden="true">{compactCount.format(displayedLikeCount)}</span>
      ) : null}
    </>
  );

  async function handleLikeClick(event: MouseEvent<HTMLButtonElement>) {
    if (!member) {
      onLikeClick(event);
      return;
    }
    if (isLiked || likePendingRef.current) return;

    const numericPlaceId = Number(place.id);
    if (!Number.isSafeInteger(numericPlaceId) || numericPlaceId <= 0) {
      setLikeError('좋아요를 처리하지 못했어요. 다시 시도해 주세요.');
      return;
    }

    likePendingRef.current = true;
    setIsLikePending(true);
    setLikeError(undefined);
    setLocalLiked(true);

    try {
      await likePlace(numericPlaceId);
    } catch (error) {
      setLocalLiked(false);
      if (isApiError(error, 401)) {
        openLogin();
      } else {
        setLikeError('좋아요를 처리하지 못했어요. 다시 시도해 주세요.');
      }
    } finally {
      likePendingRef.current = false;
      setIsLikePending(false);
    }
  }

  return (
    <article className="relative w-place-card-width max-w-full min-w-0 overflow-hidden rounded-xl bg-surface-default shadow-md">
      <div
        className={cn(
          'relative flex w-full shrink-0 items-start justify-end bg-surface-placeholder p-12',
          size === 'lg' ? 'h-place-card-thumbnail-height-lg' : 'h-place-card-thumbnail-height',
        )}
      >
        {imageSrc ? (
          <Image
            alt={`${place.name} 장소 사진`}
            className="object-cover"
            fill
            loading={eager ? 'eager' : 'lazy'}
            sizes="336px"
            src={imageSrc}
            unoptimized={imageSrc.startsWith('https://placehold.co/1200x800')}
          />
        ) : (
          <div aria-label={`${place.name} 사진 없음`} className="absolute inset-0" role="img" />
        )}
        <button
          aria-label={`${place.name} 좋아요${place.likeCount === undefined ? '' : ` ${count.format(displayedLikeCount)}개`}`}
          aria-pressed={isLiked}
          aria-busy={isLikePending}
          className={likeClassName}
          onClick={handleLikeClick}
          type="button"
          disabled={isLikePending}
        >
          {likeContent}
        </button>
        {likeError ? (
          <p
            className="absolute top-56 right-12 z-10 rounded-md bg-surface-inverse px-12 py-8 text-caption-c2 text-text-inverse"
            role="alert"
          >
            {likeError}
          </p>
        ) : null}
      </div>
      <div className="flex h-place-card-body-height min-w-0 shrink-0 flex-col items-start gap-8 px-20 pt-20 pb-24">
        <Tag type="category">{place.category}</Tag>
        <h3 className="w-full text-heading-h3 text-text-primary" title={place.name}>
          <Link
            className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-border-active focus-visible:after:ring-inset"
            href={`/places/${encodeURIComponent(place.id)}`}
          >
            <span className="block truncate">{place.name}</span>
          </Link>
        </h3>
        <p className="w-full truncate text-body-b3 text-text-secondary">{place.address}</p>
      </div>
    </article>
  );
}
