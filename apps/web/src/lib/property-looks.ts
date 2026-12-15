import { useQuery } from '@tanstack/react-query';
import { useApi } from './api-context';
import { propertyColors } from './cleans';
import { queries } from './queries';

/**
 * Each property's place in the order the properties were created (ids are time-ordered UUIDv7s). It picks the
 * property's stand-in scene and tint when it has no photo, as `propertyColors` picks its colour, so a new property
 * takes the next one and the rest keep theirs.
 */
export function propertyRanks(properties: readonly { id: string }[]): Map<string, number> {
  const ids = [...new Set(properties.map((p) => p.id))].sort();
  return new Map(ids.map((id, i) => [id, i]));
}

/**
 * The admin portal's property looks: each property's scene/tint index and colour, by creation order among every
 * property, archived ones included. So archiving, adding or renaming one never re-shuffles the others' pictures and
 * colours on screen. Until the full list has loaded it goes by `fallback` (the page's own list); `ready` says when the
 * full list is in (or failed to load, when the fallback is all there is).
 */
export function useAdminPropertyLooks(fallback: readonly { id: string }[] = [], { enabled = true } = {}) {
  const api = useApi();
  const all = useQuery({ ...queries.properties(api, true), enabled });
  const base = all.data?.items ?? fallback;
  const ranks = propertyRanks(base);
  return {
    ready: all.isSuccess || all.isError,
    rank: (id: string) => ranks.get(id) ?? 0,
    colors: propertyColors(base),
  };
}
