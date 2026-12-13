'use client';

import { useEffect, useId, useRef, useState } from 'react';

import type { OriginAddress } from '../_model/origin-address';
import { useOriginAddressSearch } from '../_model/use-origin-address-search';

interface OriginAddressSearchProps {
  /** 주소 검색 API 경로에 사용할 장소 식별자 */
  placeId: string;
  /** 검색 결과에서 출발지 주소를 선택했을 때 호출되는 콜백 */
  onSelect: (address: OriginAddress) => void;
  /** Escape 키로 주소 검색을 취소할 때 호출되는 콜백 */
  onCancel: () => void;
}

/**
 * 길찾기 패널에서 출발지 주소를 검색하고 선택하는 OriginAddressSearch 컴포넌트입니다.
 *
 * 마운트 시 검색 입력창에 포커스를 이동하고, 공백 정규화 기준 3자 이상은 600ms 디바운스 자동 검색으로, 2자 이상은 Enter 입력으로 즉시 조회합니다.
 * 패널이 마운트된 동안 세션 메모리 캐시를 유지하다가 언마운트 시 폐기하며, 오류 발생 시 자동 재시도 없이 다시 시도 버튼을 표시합니다.
 * 방향키 / Enter / Escape 키보드 탐색을 지원하고 한글 조합 입력 중에는 검색 요청과 키보드 단축 동작을 보류합니다.
 */
export function OriginAddressSearch({ placeId, onSelect, onCancel }: OriginAddressSearchProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const [input, setInput] = useState('');
  const [composing, setComposing] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const search = useOriginAddressSearch(placeId, input, composing);
  const expanded = search.status === 'ready' && search.results.length > 0;
  const active = expanded && activeIndex < search.results.length ? activeIndex : -1;

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <div
      className="flex min-w-0 flex-col gap-8"
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || composing) return;
        if (event.key === 'Escape') {
          event.preventDefault();
          onCancel();
        }
      }}
    >
      <label className="flex flex-col gap-4 rounded-xl border-2 border-border-focus bg-surface-default px-16 py-12">
        <span className="text-caption-c2 font-medium text-text-tertiary">출발</span>
        <input
          aria-activedescendant={active >= 0 ? `${id}-option-${active}` : undefined}
          aria-autocomplete="list"
          aria-controls={expanded ? `${id}-results` : undefined}
          aria-describedby={`${id}-status`}
          aria-expanded={expanded}
          aria-label="출발지 주소 검색"
          autoComplete="off"
          className="w-full min-w-0 bg-transparent text-body-b2 leading-[24px] font-medium text-text-primary outline-none placeholder:text-text-muted"
          maxLength={100}
          onChange={(event) => {
            setInput(event.target.value);
            setActiveIndex(-1);
          }}
          onCompositionEnd={() => setComposing(false)}
          onCompositionStart={() => setComposing(true)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || composing) return;
            if (expanded && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
              event.preventDefault();
              const next =
                event.key === 'ArrowDown'
                  ? (active + 1) % search.results.length
                  : (active <= 0 ? search.results.length : active) - 1;
              setActiveIndex(next);
              document.getElementById(`${id}-option-${next}`)?.scrollIntoView({ block: 'nearest' });
            } else if (event.key === 'Enter') {
              event.preventDefault();
              // 활성화된 결과 항목이 있으면 선택하고, 없으면 현재 입력값으로 즉시 검색을 요청한다.
              if (active >= 0) onSelect(search.results[active]);
              else search.submit();
            }
          }}
          placeholder="출발지를 입력하세요"
          ref={inputRef}
          role="combobox"
          value={input}
        />
      </label>
      {expanded ? (
        <ul
          aria-label="출발지 주소 검색 결과"
          className="max-h-[240px] overflow-y-auto rounded-xl border border-border-default bg-surface-default py-8"
          id={`${id}-results`}
          role="listbox"
        >
          {search.results.map((address, index) => (
            <li
              key={`${address.latitude}/${address.longitude}/${address.label}`}
              role="presentation"
            >
              <button
                aria-selected={active === index}
                className="min-h-option-row w-full cursor-pointer px-16 py-12 text-left text-caption-c2 font-medium break-words text-text-primary hover:bg-state-hover aria-selected:bg-state-hover"
                id={`${id}-option-${index}`}
                onClick={() => onSelect(address)}
                onMouseMove={() => setActiveIndex(index)}
                role="option"
                tabIndex={-1}
                type="button"
              >
                {address.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <p aria-live="polite" className="sr-only" id={`${id}-status`} role="status">
        {search.status === 'idle'
          ? search.query.length < 2
            ? '주소를 2자 이상 입력해주세요.'
            : search.query.length < 3
              ? 'Enter로 검색하거나 주소를 3자 이상 입력해주세요.'
              : 'Enter로 바로 검색하거나 잠시 후 자동 검색됩니다.'
          : search.status === 'loading'
            ? '주소 검색 중'
            : search.status === 'error'
              ? search.message
              : search.results.length === 0
                ? '검색 결과가 없습니다. 다른 주소를 입력해주세요.'
                : `검색 결과 ${search.results.length}개`}
      </p>
      {search.status === 'error' ? (
        <button
          className="cursor-pointer text-body-b3 text-text-brand underline underline-offset-4"
          onClick={search.retry}
          type="button"
        >
          다시 시도
        </button>
      ) : null}
    </div>
  );
}
