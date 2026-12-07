import type { Trip } from '@/shared/api';

/** '2026-11-16' → '2026.11.16' */
const dot = (date: string) => date.replaceAll('-', '.');

/** 출발·귀국 날짜 중 있는 것만으로 기간을 보여 줍니다. Pick으로 두 칸만 받아 Trip 전체가 없어도 부를 수 있습니다. */
export const formatTripDates = ({ startDate, endDate }: Pick<Trip, 'startDate' | 'endDate'>) => {
  if (startDate && endDate) return `${dot(startDate)} ~ ${dot(endDate)}`;
  if (startDate) return `${dot(startDate)} 출발`;
  if (endDate) return `${dot(endDate)} 귀국`;
  return '날짜 미정';
};
