/** Chart series built from several properties' month figures (reporting/monthly.ts). Display only: no money. */

/** Per day: properties with the night booked, and properties where it could be sold. */
export function nightsByDay(figures: { bookedByDay: number[]; unavailableByDay: number[] }[]) {
  const days = figures[0]?.bookedByDay.length ?? 0;
  return Array.from({ length: days }, (_, d) => ({
    booked: figures.reduce((n, f) => n + f.bookedByDay[d]!, 0),
    available: figures.reduce((n, f) => n + 1 - f.unavailableByDay[d]!, 0),
  }));
}

/** Every property's stays that make up its gross, in check-in order, each with its property. */
export function grossByStay(
  figures: { propertyId: string; grossByStay: { checkIn: string; checkOut: string; grossCents: number }[] }[],
) {
  return figures
    .flatMap((f) => f.grossByStay.map((s) => ({ ...s, propertyId: f.propertyId })))
    .sort((a, b) => (a.checkIn < b.checkIn ? -1 : a.checkIn > b.checkIn ? 1 : 0))
    .map((s) => ({
      propertyId: s.propertyId,
      checkInDate: s.checkIn,
      checkOutDate: s.checkOut,
      grossCents: s.grossCents,
    }));
}
