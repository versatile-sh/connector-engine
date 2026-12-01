import { matches } from "../discover/catalog";

/** What a palette row opens: a console page, an installed item, or a catalog entry's review. */
export type PaletteKind = "page" | "connector" | "skill" | "catalog";

/** One row of the palette: its id, kind, title, a muted hint, an icon address and where it goes. */
export type PaletteItem = { id: string; kind: PaletteKind; title: string; hint: string; icon?: string; href: string; text: string };

/** A titled run of rows in the order they are drawn. */
export type PaletteGroup = { kind: PaletteKind; items: PaletteItem[] };

const LIMITS: Record<PaletteKind, number> = { page: 9, connector: 6, skill: 6, catalog: 8 };

const ORDER: readonly PaletteKind[] = ["page", "connector", "skill", "catalog"];

const score = (item: PaletteItem, query: string): number => {
  const q = query.trim().toLowerCase();
  const title = item.title.toLowerCase();
  if (title === q) return 0;
  if (title.startsWith(q)) return 1;
  if (title.split(/\s+/).some((word) => word.startsWith(q))) return 2;
  return 3;
};

/** The rows that match the query, grouped by kind and capped per group; an empty query shows only pages and installed items. */
export function paletteGroups(items: readonly PaletteItem[], query: string): PaletteGroup[] {
  const blank = query.trim() === "";
  return ORDER.flatMap((kind) => {
    if (blank && kind === "catalog") return [];
    const found = items.filter((item) => item.kind === kind && (blank || matches(item.text, query)));
    const ranked = blank ? found : [...found].sort((a, b) => score(a, query) - score(b, query));
    const shown = ranked.slice(0, LIMITS[kind]);
    return shown.length > 0 ? [{ kind, items: shown }] : [];
  });
}

/** The row the arrows land on from `at` over `count` rows, wrapping at both ends; Home and End jump to them. */
export function stepPalette(key: string, at: number, count: number): number | undefined {
  if (count === 0) return undefined;
  if (key === "ArrowDown") return (at + 1) % count;
  if (key === "ArrowUp") return (at - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return undefined;
}

/** Whether a key press opens the palette: Ctrl or Cmd with K, never with other modifiers. */
export const opensPalette = (event: { key: string; metaKey: boolean; ctrlKey: boolean; altKey: boolean; shiftKey: boolean }): boolean =>
  event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey;
