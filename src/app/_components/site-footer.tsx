'use client';

import { usePathname } from 'next/navigation';

import { Footer } from '@/shared/ui';

/** 지도 / 길찾기 화면에서는 숨기고 나머지 경로에서 사이트 Footer를 표시합니다. */
export function SiteFooter() {
  const pathname = usePathname();

  if (/^\/places\/[^/]+\/(map|directions)$/.test(pathname)) return null;

  return (
    <Footer termsHref="/terms" privacyHref="/privacy" contactHref="mailto:contact@example.com" />
  );
}
