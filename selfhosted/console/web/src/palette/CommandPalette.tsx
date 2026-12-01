import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import { ConnectorIcon } from "../connectors/ConnectorIcon";
import { catalogConnectorsQuery, catalogSkillsQuery, reviewHref } from "../discover/queries";
import { useT } from "../i18n/I18nProvider";
import type { MessageKey } from "../i18n";
import { useViewer } from "../people/useViewer";
import { connectorsQuery, skillsQuery } from "../queries";
import { navigate } from "../router";
import { NAV_GROUPS } from "../shell/shell";
import { Icon } from "../ui/Icon";
import { PRESS } from "../ui/styles";
import { opensPalette, paletteGroups, stepPalette, type PaletteItem, type PaletteKind } from "./palette";

const GROUP_LABEL: Record<PaletteKind, MessageKey> = { page: "palette.group.pages", connector: "palette.group.connectors", skill: "palette.group.skills", catalog: "palette.group.catalog" };

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);

function usePaletteItems(query: string): PaletteItem[] {
  const open = true;
  const t = useT();
  const viewer = useViewer();
  const connectors = useQuery({ ...connectorsQuery, enabled: open });
  const skills = useQuery({ ...skillsQuery, enabled: open });
  const browse = open && query.trim().length > 1;
  const catalogConnectors = useQuery({ ...catalogConnectorsQuery, enabled: browse && viewer.can("connectors.manage") });
  const catalogSkills = useQuery({ ...catalogSkillsQuery, enabled: browse && viewer.can("skills.manage") });
  return useMemo(() => {
    const pages: PaletteItem[] = NAV_GROUPS.flatMap((group) =>
      group.items.map((item) => ({ id: `page:${item.href}`, kind: "page" as const, title: t(item.label), hint: t(group.label), href: item.href, text: `${t(item.label)} ${item.section}` })),
    );
    const installedConnectors: PaletteItem[] = (connectors.data ?? []).map((c) => ({
      id: `connector:${c.id}`,
      kind: "connector",
      title: c.title,
      hint: c.publisher ?? c.alias,
      ...(c.icon ? { icon: c.icon } : {}),
      href: `/connectors/${encodeURIComponent(c.id)}`,
      text: `${c.title} ${c.alias} ${c.publisher ?? ""} ${c.description ?? ""}`,
    }));
    const installedSkills: PaletteItem[] = (skills.data ?? []).map((s) => ({
      id: `skill:${s.id}`,
      kind: "skill",
      title: s.title,
      hint: s.publisher ?? s.alias,
      ...(s.icon ? { icon: s.icon } : {}),
      href: `/skills?skill=${encodeURIComponent(s.id)}`,
      text: `${s.title} ${s.alias} ${s.description ?? ""}`,
    }));
    const catalog: PaletteItem[] = [
      ...(catalogConnectors.data?.entries ?? []).map((e) => ({
        id: `catalog:c:${e.id}`,
        kind: "catalog" as const,
        title: e.title,
        hint: t("palette.catalogConnector"),
        ...(e.icon ? { icon: e.icon } : {}),
        href: reviewHref("connectors", e.id, e.listing),
        text: `${e.title} ${e.publisher} ${e.description}`,
      })),
      ...(catalogSkills.data?.entries ?? []).map((e) => ({
        id: `catalog:s:${e.id}`,
        kind: "catalog" as const,
        title: e.title,
        hint: t("palette.catalogSkill"),
        ...(e.avatar ? { icon: e.avatar } : {}),
        href: reviewHref("skills", e.id, e.listing),
        text: `${e.title} ${e.repository} ${e.description}`,
      })),
    ];
    return [...pages, ...installedConnectors, ...installedSkills, ...catalog];
  }, [t, connectors.data, skills.data, catalogConnectors.data, catalogSkills.data]);
}

function Palette({ onClose }: { onClose: () => void }) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useId();
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const deferred = useDeferredValue(query);
  const items = usePaletteItems(deferred);
  const groups = useMemo(() => paletteGroups(items, deferred), [items, deferred]);
  const rows = groups.flatMap((group) => group.items);
  const active = rows[Math.min(at, rows.length - 1)];
  const [opener] = useState(() => document.activeElement);

  useEffect(function showOverThePage() {
    dialog.current?.showModal();
    return () => {
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [opener]);

  useEffect(
    function keepActiveRowInView() {
      if (active) document.getElementById(`${list}-${active.id}`)?.scrollIntoView({ block: "nearest" });
    },
    [active, list],
  );

  const go = (item: PaletteItem | undefined) => {
    if (!item) return;
    onClose();
    navigate(item.href);
  };

  return (
    <dialog
      ref={dialog}
      aria-label={t("palette.title")}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="sheet m-auto mt-[12vh] w-[min(40rem,calc(100vw-2rem))] max-w-none flex-col overflow-hidden vignette-top rounded-2xl border border-line-strong bg-ink-raised p-0 text-paper shadow-[0_24px_60px_-20px_rgb(0_0_0/0.6)] backdrop:bg-ink-sunken/70 open:flex max-md:mt-4"
    >
      <label className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-5">
        <Icon name="search" className="size-[1.1rem] shrink-0 text-muted" />
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls={list}
          aria-activedescendant={active ? `${list}-${active.id}` : undefined}
          aria-label={t("palette.title")}
          placeholder={t("palette.placeholder")}
          value={query}
          autoComplete="off"
          spellCheck={false}
          className="h-full min-w-0 flex-1 bg-transparent text-base caret-lime placeholder:text-muted-light focus-visible:outline-none"
          onChange={(event) => {
            setQuery(event.target.value);
            setAt(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              go(active);
              return;
            }
            const next = stepPalette(event.key, Math.min(at, rows.length - 1), rows.length);
            if (next === undefined) return;
            event.preventDefault();
            setAt(next);
          }}
        />
        <kbd className="hidden rounded-md border border-line-strong px-1.5 py-0.5 font-mono text-[0.6875rem] text-muted sm:inline">Esc</kbd>
      </label>
      <div id={list} role="listbox" aria-label={t("palette.results")} className="max-h-[min(26rem,60dvh)] overflow-y-auto overscroll-contain p-2">
        {rows.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-muted">{t("palette.none", { query: deferred.trim() })}</p>
        ) : (
          groups.map((group) => (
            <div key={group.kind} role="group" aria-label={t(GROUP_LABEL[group.kind])} className="pb-1">
              <p className="px-3 pt-2 pb-1 text-xs font-medium text-muted">{t(GROUP_LABEL[group.kind])}</p>
              {group.items.map((item) => {
                const current = item.id === active?.id;
                return (
                  <div
                    key={item.id}
                    id={`${list}-${item.id}`}
                    role="option"
                    aria-selected={current}
                    onPointerMove={() => setAt(rows.indexOf(item))}
                    onClick={() => go(item)}
                    className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 transition-colors duration-150 ${current ? "bg-paper/10 text-paper" : "text-paper/85"}`}
                  >
                    {item.kind === "page" ? (
                      <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center text-muted">
                        <Icon name={NAV_GROUPS.flatMap((g) => g.items).find((nav) => nav.href === item.href)?.icon ?? "dashboard"} className="size-4" />
                      </span>
                    ) : (
                      <ConnectorIcon src={item.icon} title={item.title} size="xs" />
                    )}
                    <span className="min-w-0 flex-1 truncate text-sm">{item.title}</span>
                    <span className="max-w-[40%] truncate font-mono text-xs text-muted">{item.hint}</span>
                    {current ? <Icon name="back" className="size-3.5 shrink-0 rotate-180 text-muted" /> : null}
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>
      <div className="flex shrink-0 items-center gap-4 border-t border-line px-5 py-2.5 font-mono text-[0.6875rem] text-muted">
        <span>↑↓ {t("palette.move")}</span>
        <span>↵ {t("palette.open")}</span>
        <span className="ml-auto truncate">{t("palette.hint")}</span>
      </div>
    </dialog>
  );
}

/** The search button of the top strip and the palette it opens, also on Ctrl or Cmd with K from anywhere in the console: pages, installed connectors and skills, and the hub catalog. */
export function CommandPalette() {
  const t = useT();
  const [open, setOpen] = useState(false);
  useEffect(function listenForTheShortcut() {
    const onKey = (event: KeyboardEvent) => {
      if (!opensPalette(event)) return;
      event.preventDefault();
      setOpen((now) => !now);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-keyshortcuts="Control+K Meta+K"
        aria-label={t("palette.button")}
        title={t("palette.button")}
        className={`flex h-9 w-full items-center gap-2.5 rounded-xl border border-line bg-ink/60 px-3 text-sm text-muted hover:border-line-strong hover:text-paper group-data-rail/side:justify-center group-data-rail/side:px-0 ${PRESS}`}
      >
        <Icon name="search" className="size-4 shrink-0" />
        <span className="flex-1 truncate text-left group-data-rail/side:hidden">{t("palette.button")}</span>
        <kbd className="font-mono text-[0.6875rem] text-muted-light group-data-rail/side:hidden">{isMac() ? "⌘K" : "Ctrl K"}</kbd>
      </button>
      {open ? <Palette onClose={() => setOpen(false)} /> : null}
    </>
  );
}
