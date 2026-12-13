import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        pathname: '/1200x800',
      },
      // 한국관광공사 관광정보(TourAPI) 이미지. 원본 데이터에 http 주소도 섞여 있습니다.
      {
        protocol: 'https',
        hostname: 'tong.visitkorea.or.kr',
        pathname: '/**',
      },
      {
        protocol: 'http',
        hostname: 'tong.visitkorea.or.kr',
        pathname: '/**',
      },
    ],
  },
  rewrites() {
    return [{ source: '/', destination: '/places' }];
  },
  allowedDevOrigins: ['127.0.0.1'],
};

export default nextConfig;
