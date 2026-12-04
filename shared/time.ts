/** Wording for relative times; the client passes a translated one. */
export interface RelativeTimeText {
  justNow: string;
  minutesAgo(minutes: number): string;
  hoursAgo(hours: number): string;
  daysAgo(days: number): string;
}

export const ENGLISH_RELATIVE_TIME: RelativeTimeText = {
  justNow: "just now",
  minutesAgo: (minutes) => `${minutes}m ago`,
  hoursAgo: (hours) => `${hours}h ago`,
  daysAgo: (days) => `${days}d ago`,
};

export function relativeTime(iso: string | null | undefined, now: number = Date.now(), text: RelativeTimeText = ENGLISH_RELATIVE_TIME): string {
  if (!iso) return "";
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 60) return text.justNow;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return text.minutesAgo(minutes);
  const hours = Math.round(minutes / 60);
  if (hours < 24) return text.hoursAgo(hours);
  const days = Math.round(hours / 24);
  if (days < 30) return text.daysAgo(days);
  return new Date(then).toISOString().slice(0, 10);
}
