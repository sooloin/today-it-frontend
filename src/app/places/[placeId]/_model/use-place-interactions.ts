'use client';

import { useState } from 'react';

import { isApiError, likePlace, scrapPlace, unscrapPlace } from '@/shared/api';

interface UsePlaceInteractionsOptions {
  placeId: string;
  initialLiked?: boolean;
  initialBookmarked?: boolean;
  onNotice: (title: string, link?: boolean) => void;
}

function parseNumericPlaceId(placeId: string): number | null {
  if (!/^\d+$/.test(placeId)) {
    return null;
  }
  const parsed = Number(placeId);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

/**
 * 장소 상세의 스크랩(POST/DELETE)과 좋아요(POST) 상호작용을 관리한다.
 * 요청 중 중복 클릭을 방지하고, 실패 시 상태를 복구하며 인증(401)과 일반 오류 안내를 전달한다.
 */
export function usePlaceInteractions({
  placeId,
  initialLiked = false,
  initialBookmarked = false,
  onNotice,
}: UsePlaceInteractionsOptions) {
  const [liked, setLiked] = useState(initialLiked);
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [isScrapPending, setIsScrapPending] = useState(false);
  const [isLikePending, setIsLikePending] = useState(false);

  const numericPlaceId = parseNumericPlaceId(placeId);

  async function toggleScrap() {
    if (isScrapPending) {
      return;
    }

    const nextBookmarked = !bookmarked;

    if (numericPlaceId === null) {
      onNotice('유효하지 않은 장소 정보예요.');
      return;
    }

    setIsScrapPending(true);
    setBookmarked(nextBookmarked);

    try {
      if (nextBookmarked) {
        await scrapPlace(numericPlaceId);
        onNotice('스크랩했어요', true);
      } else {
        await unscrapPlace(numericPlaceId);
        onNotice('스크랩을 취소했어요', false);
      }
    } catch (error) {
      setBookmarked(!nextBookmarked);
      onNotice(
        isApiError(error, 401)
          ? '로그인 후 이용할 수 있어요.'
          : '스크랩 처리에 실패했어요. 다시 시도해 주세요.',
      );
    } finally {
      setIsScrapPending(false);
    }
  }

  async function requestLike() {
    if (isLikePending) {
      return;
    }

    if (numericPlaceId === null) {
      onNotice('유효하지 않은 장소 정보예요.');
      return;
    }

    setIsLikePending(true);
    setLiked(true);

    try {
      await likePlace(numericPlaceId);
    } catch (error) {
      setLiked(false);
      onNotice(
        isApiError(error, 401)
          ? '로그인 후 이용할 수 있어요.'
          : '좋아요 처리에 실패했어요. 다시 시도해 주세요.',
      );
    } finally {
      setIsLikePending(false);
    }
  }

  return {
    liked,
    bookmarked,
    isScrapPending,
    isLikePending,
    toggleScrap,
    requestLike,
  };
}
