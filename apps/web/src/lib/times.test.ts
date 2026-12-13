import { describe, expect, it } from 'vitest';
import { clockLabel, clockParts, clockValue, minuteChoices } from './times';

describe('clock times', () => {
  it.each([
    ['00:00', { hour: 12, minute: 0, pm: false }, '12:00 AM'],
    ['09:05', { hour: 9, minute: 5, pm: false }, '9:05 AM'],
    ['11:00', { hour: 11, minute: 0, pm: false }, '11:00 AM'],
    ['12:00', { hour: 12, minute: 0, pm: true }, '12:00 PM'],
    ['16:30', { hour: 4, minute: 30, pm: true }, '4:30 PM'],
    ['23:45', { hour: 11, minute: 45, pm: true }, '11:45 PM'],
  ])('%s ↔ parts and label', (hhmm, parts, label) => {
    expect(clockParts(hhmm)).toEqual(parts);
    expect(clockValue(parts)).toBe(hhmm);
    expect(clockLabel(hhmm)).toBe(label);
  });

  it('reads seconds and unreadable values safely', () => {
    expect(clockParts('15:00:00')).toEqual({ hour: 3, minute: 0, pm: true });
    expect(clockParts('')).toEqual({ hour: 12, minute: 0, pm: false });
  });

  it('offers the quarter hours, keeping an odd current minute', () => {
    expect(minuteChoices(30)).toEqual([0, 15, 30, 45]);
    expect(minuteChoices(5)).toEqual([0, 5, 15, 30, 45]);
  });
});
