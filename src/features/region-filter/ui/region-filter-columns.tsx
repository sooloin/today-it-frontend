'use client';

import { cn } from '@/shared/lib';
import { RegionRow } from '@/shared/ui';

import type { RegionOption, RegionSelection, RegionSelectionGuard } from '../model/region-filter';
import { useRegionFilterColumns } from '../model/use-region-filter-columns';

export interface RegionFilterColumnsProps {
  regions: readonly RegionOption[];
  selections: RegionSelection[];
  onChange: (next: RegionSelection[]) => void;
  /** 화면별 전체 필터 개수 제한 */
  isAllowed?: RegionSelectionGuard;
  className?: string;
}

/**
 * 피그마 `Search/Region Columns`의 시/도 · 시/군/구 · 세부 지역 3열 선택 영역입니다.
 *
 * 처음에는 고른 시/도만 펼치고, 고른 것이 없으면 2열에 "시/도를 먼저 선택해주세요"를 보입니다.
 * 시/군/구는 시/도 전체를 포함해 최대 3개까지 고를 수 있고, 하위 지역이 있는 시/군/구는
 * ›를 눌러 3열에서 세부 지역을 고릅니다. 장소와 코스 필터 팝업이 함께 사용합니다.
 */
export function RegionFilterColumns({
  regions,
  selections,
  onChange,
  isAllowed,
  className,
}: RegionFilterColumnsProps) {
  const {
    activeRegionId,
    selectedRegion,
    districtIds,
    districtGroups,
    activeDistrictId,
    activeDistrict,
    isWholeRegionSelected,
    isWholeRegionDisabled,
    isDistrictDisabled,
    selectRegion,
    selectDistrict,
    toggleWhole,
    toggleDistrict,
  } = useRegionFilterColumns({ selections, regions, onChange, isAllowed });

  return (
    <div
      className={cn(
        'grid min-h-0 grid-cols-1 overflow-hidden rounded-2xl border border-border-default sm:h-[330px] sm:grid-cols-3',
        className,
      )}
      data-slot="region-columns"
    >
      <div className="flex h-[180px] min-h-0 min-w-0 flex-col border-b border-border-default sm:h-auto sm:border-r sm:border-b-0">
        <p className="flex h-40 shrink-0 items-center px-16 text-caption-c1 text-text-tertiary">
          시/도
        </p>
        <div className="min-h-0 overflow-y-auto">
          {regions.map((region) => (
            <button
              className={cn(
                'flex h-48 w-full shrink-0 cursor-pointer items-center px-16 text-left text-body-b2 text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-active focus-visible:ring-inset',
                activeRegionId === region.id && 'bg-surface-subtle',
              )}
              aria-current={activeRegionId === region.id ? 'true' : undefined}
              key={region.id}
              onClick={() => selectRegion(region.id)}
              type="button"
            >
              <span className="truncate">{region.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex h-[220px] min-h-0 min-w-0 flex-col border-b border-border-default sm:h-auto sm:border-r sm:border-b-0">
        <div className="flex h-40 shrink-0 items-center gap-8 px-16 text-text-tertiary">
          <span className="shrink-0 text-caption-c1">시/군/구</span>
          <span className="min-w-0 truncate text-caption-c2">최대 3개 선택</span>
        </div>
        <div className="min-h-0 overflow-y-auto">
          {selectedRegion ? (
            <>
              <RegionRow
                label="전체"
                checked={isWholeRegionSelected}
                checkDisabled={isWholeRegionDisabled}
                onCheckedChange={toggleWhole}
              />
              {districtGroups.length === 0 ? (
                <p className="px-16 py-12 text-caption-c2 text-text-tertiary">
                  선택할 시/군/구가 없어요. 시/도 전체로 검색할 수 있어요.
                </p>
              ) : null}
              {districtGroups.map(({ district, children }) => {
                const checked = districtIds.includes(district.id);
                return (
                  <RegionRow
                    key={district.id}
                    label={district.label}
                    checked={checked}
                    checkDisabled={isDistrictDisabled(district.id)}
                    onCheckedChange={() => toggleDistrict(district.id)}
                    onNavigate={children.length ? () => selectDistrict(district.id) : undefined}
                    selected={activeDistrictId === district.id}
                  />
                );
              })}
            </>
          ) : (
            <p className="px-16 py-12 text-center text-caption-c2 text-text-muted sm:pt-[120px]">
              시/도를 먼저 선택해주세요
            </p>
          )}
        </div>
      </div>
      <div className="flex h-[120px] min-h-0 min-w-0 flex-col sm:h-auto">
        <div className="flex h-40 shrink-0 items-center gap-8 px-16 text-text-tertiary">
          <span className="shrink-0 text-caption-c1">세부 지역</span>
          <span className="min-w-0 truncate text-caption-c2">선택하지 않으면 해당 지역 전체</span>
        </div>
        <div className="min-h-0 overflow-y-auto">
          {activeDistrict?.children.length ? (
            activeDistrict.children.map((child) => {
              const checked = districtIds.includes(child.id);
              return (
                <RegionRow
                  key={child.id}
                  label={child.shortLabel ?? child.label}
                  checked={checked}
                  checkDisabled={isDistrictDisabled(child.id)}
                  onCheckedChange={() => toggleDistrict(child.id)}
                />
              );
            })
          ) : (
            <p className="px-16 py-12 text-center text-caption-c2 text-text-muted sm:pt-[120px]">
              하위 지역이 있는 시/군/구를 선택하면 보여요
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
