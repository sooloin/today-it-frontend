import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import type { CourseSummary } from '../_model/course';
import { recommendedCourses } from '../_model/courses.fixtures';
import {
  popularCoursesQueryOptions,
  recommendedCoursesQueryOptions,
  updateCachedCourseLike,
} from './course-home';

const course = recommendedCourses[0] as CourseSummary;
const other = recommendedCourses[1] as CourseSummary;

describe('코스 홈 쿼리', () => {
  it('좋아요 여부가 회원마다 달라서 인기 코스 키를 회원별로 나눈다', () => {
    expect(popularCoursesQueryOptions('member-a').queryKey).not.toEqual(
      popularCoursesQueryOptions('member-b').queryKey,
    );
    expect(popularCoursesQueryOptions('').queryKey).not.toEqual(
      popularCoursesQueryOptions('member-a').queryKey,
    );
  });

  it('좋아요를 누르면 추천·인기 목록에 있는 같은 코스를 함께 바꾼다', () => {
    const queryClient = new QueryClient();
    const recommendedKey = recommendedCoursesQueryOptions('member-a', {}).queryKey;
    const popularKey = popularCoursesQueryOptions('member-a').queryKey;
    queryClient.setQueryData(recommendedKey, [course, other]);
    queryClient.setQueryData(popularKey, [{ ...course, liked: false }]);

    updateCachedCourseLike(queryClient, course.id, { liked: true, countDelta: 1 });

    expect(queryClient.getQueryData(recommendedKey)).toEqual([
      { ...course, liked: true, likeCount: course.likeCount + 1 },
      other,
    ]);
    expect(queryClient.getQueryData(popularKey)).toEqual([
      { ...course, liked: true, likeCount: course.likeCount + 1 },
    ]);
  });

  it('좋아요 수를 되돌려도 0보다 작아지지 않는다', () => {
    const queryClient = new QueryClient();
    const popularKey = popularCoursesQueryOptions('').queryKey;
    queryClient.setQueryData(popularKey, [{ ...course, likeCount: 0 }]);

    updateCachedCourseLike(queryClient, course.id, { liked: false, countDelta: -1 });

    expect(queryClient.getQueryData<CourseSummary[]>(popularKey)?.[0]?.likeCount).toBe(0);
  });
});
