import type { TimelineDayDto, TimelineDto } from '@memorymap/shared';

export interface TimelineMonth {
  month: string;
  days: TimelineDayDto[];
}

/** Joins loaded pages into months. A day split across two pages becomes one day. */
export function toMonths(pages: TimelineDto[]): TimelineMonth[] {
  const days = new Map<string, TimelineDayDto>();
  for (const day of pages.flatMap((page) => page.days)) {
    const existing = days.get(day.date);
    days.set(day.date, existing ? { ...day, photos: [...existing.photos, ...day.photos] } : day);
  }
  const months = new Map<string, TimelineMonth>();
  for (const day of days.values()) {
    const key = day.date.slice(0, 7);
    const month = months.get(key) ?? { month: key, days: [] };
    month.days.push(day);
    months.set(key, month);
  }
  return [...months.values()];
}
