/** A wall-clock time ("HH:MM", 24-hour) as the 12-hour parts a person picks. */
export interface ClockParts {
  /** 1–12. */
  hour: number;
  /** 0–59. */
  minute: number;
  pm: boolean;
}

/** "16:30" → { hour: 4, minute: 30, pm: true }. Anything unreadable reads as midnight. */
export function clockParts(hhmm: string): ClockParts {
  const match = /^(\d{1,2}):(\d{2})/.exec(hhmm);
  const h = match ? Math.min(23, Number(match[1])) : 0;
  const m = match ? Math.min(59, Number(match[2])) : 0;
  return { hour: h % 12 === 0 ? 12 : h % 12, minute: m, pm: h >= 12 };
}

/** { hour: 4, minute: 30, pm: true } → "16:30". */
export function clockValue({ hour, minute, pm }: ClockParts): string {
  const h = (hour % 12) + (pm ? 12 : 0);
  return `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** "16:00" → "4:00 PM" (always with minutes, for a time field). */
export function clockLabel(hhmm: string): string {
  const { hour, minute, pm } = clockParts(hhmm);
  return `${hour}:${String(minute).padStart(2, '0')} ${pm ? 'PM' : 'AM'}`;
}

/** The minutes a time picker offers: the quarter hours, plus the current minute if it's something else. */
export function minuteChoices(current: number): number[] {
  const quarters = [0, 15, 30, 45];
  return quarters.includes(current) ? quarters : [...quarters, current].sort((a, b) => a - b);
}
