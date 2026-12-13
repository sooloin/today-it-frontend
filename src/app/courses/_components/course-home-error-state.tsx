import { useId } from 'react';

import { Button, Icon } from '@/shared/ui';

interface CourseHomeErrorStateProps {
  onRetry: () => void;
}

/** 코스 홈 화면 전체를 불러오지 못했을 때 다시 시도를 안내합니다. */
export function CourseHomeErrorState({ onRetry }: CourseHomeErrorStateProps) {
  return (
    <main className="mx-auto flex w-full max-w-[calc(var(--spacing-header-width)+48px)] flex-1 flex-col items-center px-24 pt-48 pb-96">
      <CourseHomeErrorContent headingLevel="h1" onRetry={onRetry} />
    </main>
  );
}

interface CourseHomeErrorContentProps extends CourseHomeErrorStateProps {
  /** 제목 수준. 화면 전체 오류는 `h1`, 섹션 안 오류는 `h3`입니다. (기본값: `h3`) */
  headingLevel?: 'h1' | 'h3';
}

/** 코스 목록을 불러오지 못했을 때 섹션 안에서 다시 시도를 안내합니다. */
export function CourseHomeErrorContent({
  onRetry,
  headingLevel: Heading = 'h3',
}: CourseHomeErrorContentProps) {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="flex h-[376px] w-full flex-col items-center justify-center gap-24 py-96"
      data-slot="course-home-error-state"
      role="alert"
    >
      <Icon className="text-icon-error" name="info" size={36} tone="inherit" />
      <div className="flex flex-col items-center gap-8 text-center">
        <Heading className="text-heading-h3 text-text-primary" id={titleId}>
          코스를 불러오지 못했어요
        </Heading>
        <p className="text-body-b2 text-text-muted">
          요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.
        </p>
      </div>
      <Button onClick={onRetry} size="md" variant="primary">
        다시 시도
      </Button>
    </section>
  );
}

/**
 * 보여 줄 코스가 없을 때의 안내입니다.
 *
 * 전용 디자인이 정해지기 전까지 오류 안내와 같은 배치·토큰을 쓰고 버튼만 뺍니다.
 */
export function CourseHomeEmptyContent() {
  return (
    <div
      className="flex h-[376px] w-full flex-col items-center justify-center gap-24 py-96"
      data-slot="course-home-empty-state"
    >
      <Icon className="text-icon-default" name="info" size={36} tone="inherit" />
      <div className="flex flex-col items-center gap-8 text-center">
        <p className="text-heading-h3 text-text-primary">아직 보여드릴 코스가 없어요</p>
        <p className="text-body-b2 text-text-muted">새로운 코스가 올라오면 여기에 보여드릴게요.</p>
      </div>
    </div>
  );
}
