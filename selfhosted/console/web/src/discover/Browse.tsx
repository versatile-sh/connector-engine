import { useState } from "react";
import { useT } from "../i18n/I18nProvider";
import { Icon } from "../ui/Icon";

/** One entry of the browse column: the key it selects, its name and how many entries it holds. */
export type BrowseItem = { key: string; label: string; count: number };

/** A titled run of browse entries that opens one at a time. */
export type BrowseGroup = { id: string; label: string; items: readonly BrowseItem[] };

type BrowseProps = { id: string; active: string; top: readonly BrowseItem[]; groups: readonly BrowseGroup[]; onSelect: (key: string) => void };

function Item({ item, active, onSelect }: { item: BrowseItem; active: boolean; onSelect: (key: string) => void }) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={active}
        onClick={() => onSelect(item.key)}
        className={`relative flex w-full items-center justify-between gap-4 rounded-lg py-1.5 pr-2 pl-3 text-left text-sm transition-colors duration-200 ${active ? "text-paper" : "text-muted hover:text-paper"}`}
      >
        <span aria-hidden="true" className={`absolute top-1/2 left-0 -mt-2 h-4 w-0.5 rounded-full bg-lime transition-[opacity,scale] duration-250 ease-settle ${active ? "scale-y-100 opacity-100" : "scale-y-0 opacity-0"}`} />
        <span className="relative grid min-w-0">
          <span className={`col-start-1 row-start-1 truncate ${active ? "font-medium" : ""}`}>{item.label}</span>
          <span aria-hidden="true" className="invisible col-start-1 row-start-1 truncate font-medium">
            {item.label}
          </span>
        </span>
        <span className={`font-mono text-xs tabular-nums transition-colors duration-200 ${active ? "text-lime" : "text-muted-light"}`}>{item.count}</span>
      </button>
    </li>
  );
}

/** The directory's browse column, as the site draws it: the top views, then category groups that open one at a time; below `lg` it folds into one button that names the chosen view. */
export function Browse({ id, active, top, groups, onSelect }: BrowseProps) {
  const t = useT();
  const [chosen, setChosen] = useState<{ group: string | null } | null>(null);
  const [browsing, setBrowsing] = useState(false);
  const holding = groups.find((group) => group.items.some((item) => item.key === active))?.id;
  const openGroup = chosen ? chosen.group : (holding ?? null);
  const activeLabel = [...top, ...groups.flatMap((group) => group.items)].find((item) => item.key === active)?.label ?? top[0]?.label;
  const select = (key: string) => {
    setBrowsing(false);
    onSelect(key);
  };
  return (
    <aside aria-labelledby={`${id}-browse-title`} className="xl:sticky xl:top-[5.5rem] xl:max-h-[calc(100dvh-7rem)] xl:self-start xl:overflow-y-auto xl:overscroll-contain xl:pb-6 xl:[scrollbar-width:none]">
      <button
        type="button"
        aria-expanded={browsing}
        aria-controls={`${id}-browse`}
        onClick={() => setBrowsing(!browsing)}
        className="flex w-full items-center justify-between gap-4 rounded-xl border border-line-strong bg-ink px-4 py-3 text-left xl:hidden"
      >
        <span className="min-w-0">
          <span className="block text-xs font-medium text-muted">{t("discover.browse")}</span>
          <span className="mt-0.5 block truncate">{activeLabel}</span>
        </span>
        <Icon name="chevron" className={`size-4 shrink-0 transition-transform duration-300 ease-glide ${browsing ? "rotate-180" : ""}`} />
      </button>
      <h2 id={`${id}-browse-title`} className="sr-only xl:not-sr-only xl:block xl:pl-3 xl:text-xs xl:font-medium xl:text-muted">
        {t("discover.browse")}
      </h2>
      <div id={`${id}-browse`} className={`${browsing ? "block" : "hidden"} mt-3 xl:mt-3 xl:block`}>
        <ul>
          {top.map((item) => (
            <Item key={item.key} item={item} active={active === item.key} onSelect={select} />
          ))}
        </ul>
        {groups.map((group) => {
          const open = openGroup === group.id;
          return (
            <div key={group.id} className="mt-4 border-t border-line pt-3">
              <h3>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={`${id}-group-${group.id}`}
                  onClick={() => setChosen({ group: open ? null : group.id })}
                  className={`flex w-full items-center justify-between gap-4 py-1.5 pr-2 pl-3 text-xs font-medium transition-colors duration-200 hover:text-paper ${holding === group.id ? "text-paper" : "text-muted"}`}
                >
                  <span className="flex items-center gap-2">
                    {group.label}
                    {holding === group.id && !open ? <span aria-hidden="true" className="size-1.5 rounded-full bg-lime" /> : null}
                  </span>
                  <Icon name="chevron" className={`size-3.5 shrink-0 transition-transform duration-300 ease-glide ${open ? "rotate-180" : ""}`} />
                </button>
              </h3>
              <div id={`${id}-group-${group.id}`} className={`grid transition-[grid-template-rows,opacity] duration-300 ease-glide ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                <ul className="min-h-0 overflow-hidden" inert={!open}>
                  {group.items.map((item) => (
                    <Item key={item.key} item={item} active={active === item.key} onSelect={select} />
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
