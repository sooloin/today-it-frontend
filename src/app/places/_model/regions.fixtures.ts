/**
 * 지역 API를 호출하지 않는 스토리/테스트 전용 응답입니다.
 * 장소와 코스가 함께 쓰도록 공용 지역 필터(`features/region-filter`)로 옮겼고, 장소에서는 기존 이름으로 다시 내보냅니다.
 */
export {
  regionOptionFixtures as placeRegionFixtures,
  regionFixtures,
} from '@/features/region-filter';
