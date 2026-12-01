import { useQuery } from "@tanstack/react-query";
import {
  createContext,
  useContext,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { errorText } from "../api";
import { useT } from "../i18n/I18nProvider";
import type { MessageKey } from "../i18n";
import { useViewer } from "../people/useViewer";
import { connectorsQuery, skillsQuery } from "../queries";
import { navigate, useLocation } from "../router";
import { EmptyState } from "../ui/EmptyState";
import { Notice } from "../ui/Notice";
import { PageHeader } from "../ui/PageHeader";
import { InBar } from "../shell/HeroSlot";
import { SearchBox } from "../ui/SearchBox";
import { Select } from "../ui/Select";
import { Tabs, tabId } from "../ui/Tabs";
import { Tag } from "../ui/Tag";
import { CHIP, PAGE, button } from "../ui/styles";

const GRID =
  "grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-5";
const COMPACT_GRID =
  "grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-4";
import { Browse, type BrowseGroup, type BrowseItem } from "./Browse";
import {
  CatalogCard,
  CatalogCardSkeleton,
  type CardTarget,
} from "./CatalogCard";
import {
  CONNECTOR_CATEGORY_GROUPS,
  SKILL_CATEGORY_GROUPS,
  categoryCounts,
  categoryGroups,
  categoryLabel,
  featuredConnectors,
  featuredSkills,
  filterConnectors,
  filterSkills,
  formatStars,
  installedKey,
  type AccessChip,
  type CatalogConnector,
  type CatalogSkill,
  type CategoryGroup,
  type ConnectorSort,
  type SkillSort,
} from "./catalog";
import {
  catalogConnectorsQuery,
  catalogSkillsQuery,
  reviewHref,
} from "./queries";
import { HUB_ORIGIN } from "../hub";

type Tab = "connectors" | "skills";

const BATCH = 60;
const NONE: readonly never[] = [];
const ACCESS: readonly AccessChip[] = [
  "any",
  "oauth",
  "api_key",
  "none",
  "unknown",
];
const CATEGORY = "category:";

const viewOf = <V extends string>(key: string): V | { category: string } =>
  key.startsWith(CATEGORY)
    ? { category: key.slice(CATEGORY.length) }
    : (key as V);

function groupsOf(
  present: Map<string, number>,
  groups: readonly CategoryGroup[],
): BrowseGroup[] {
  return categoryGroups([...present.keys()], groups).map((group) => ({
    id: group.id,
    label: group.label,
    items: group.slugs.map((slug) => ({
      key: `${CATEGORY}${slug}`,
      label: categoryLabel(slug),
      count: present.get(slug) ?? 0,
    })),
  }));
}

function useBatches(reset: string) {
  const [state, setState] = useState({ reset, limit: BATCH });
  const limit = state.reset === reset ? state.limit : BATCH;
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(
    function growOnScroll() {
      const node = sentinel.current;
      if (!node) return;
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting))
            setState((now) => ({
              reset,
              limit: (now.reset === reset ? now.limit : BATCH) + BATCH,
            }));
        },
        { rootMargin: "600px 0px" },
      );
      observer.observe(node);
      return () => observer.disconnect();
    },
    [reset],
  );
  return { limit, sentinel };
}

function Results<T>({
  title,
  shown,
  compact = false,
  total,
  rows,
  render,
  reset,
}: {
  title?: string;
  shown?: boolean;
  compact?: boolean;
  total: number;
  rows: readonly T[];
  render: (row: T) => ReactNode;
  reset: string;
}) {
  const t = useT();
  const { limit, sentinel } = useBatches(reset);
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-4">
        {title ? (
          <h2 className="text-sm font-medium text-muted">{title}</h2>
        ) : (
          <span />
        )}
        {shown ? (
          <span className="font-mono text-xs text-muted tabular-nums">
            {t("discover.shown", { shown: rows.length, total })}
          </span>
        ) : null}
      </div>
      <ul className={compact ? COMPACT_GRID : GRID}>
        {rows.slice(0, limit).map(render)}
      </ul>
      {rows.length > limit ? (
        <div ref={sentinel} aria-hidden="true" className="h-px" />
      ) : null}
    </section>
  );
}

function ConnectorFacts({ entry }: { entry: CatalogConnector }) {
  const t = useT();
  return (
    <>
      {entry.verified ? <Tag tone="paper">{t("discover.verified")}</Tag> : null}
      {entry.trending ? (
        <Tag tone="lime" dot>
          {t("discover.trending")}
        </Tag>
      ) : null}
      {entry.functions > 0 ? (
        <Tag>{t("connectors.functions", { count: entry.functions })}</Tag>
      ) : null}
      {entry.auth !== "unknown" ? (
        <Tag>{t(`discover.access.${entry.auth}` as MessageKey)}</Tag>
      ) : null}
    </>
  );
}

function SkillFacts({ entry }: { entry: CatalogSkill }) {
  const t = useT();
  return (
    <>
      <Tag>★ {formatStars(entry.stars)}</Tag>
      {entry.category ? <Tag>{categoryLabel(entry.category)}</Tag> : null}
      {entry.has_scripts ? (
        <Tag tone="amber" dot>
          {t("discover.scripts")}
        </Tag>
      ) : entry.needs_shell ? (
        <Tag tone="amber" dot>
          {t("discover.needsShell")}
        </Tag>
      ) : null}
    </>
  );
}

const ToolSlot = createContext<HTMLElement | null>(null);

function Toolbar({
  active,
  children,
}: {
  active: boolean;
  children: ReactNode;
}) {
  const slot = useContext(ToolSlot);
  return active && slot ? createPortal(children, slot) : null;
}

function NoMatch({ onClear }: { onClear: () => void }) {
  const t = useT();
  return (
    <EmptyState
      icon="search"
      title={t("discover.none.title")}
      body={t("discover.none.body")}
    >
      <button
        type="button"
        className={button({ variant: "secondary", size: "sm" })}
        onClick={onClear}
      >
        {t("discover.clear")}
      </button>
    </EmptyState>
  );
}

function Skeletons() {
  return (
    <ul className={GRID}>
      {Array.from({ length: 9 }, (_, card) => (
        <CatalogCardSkeleton key={card} />
      ))}
    </ul>
  );
}

function ConnectorsView({ active }: { active: boolean }) {
  const t = useT();
  const catalog = useQuery(catalogConnectorsQuery);
  const installed = useQuery(connectorsQuery);
  const manage = useViewer().can("connectors.manage");
  const [query, setQuery] = useState("");
  const [view, setView] = useState("all");
  const [access, setAccess] = useState<AccessChip>("any");
  const [sort, setSort] = useState<ConnectorSort>("popular");
  const deferred = useDeferredValue(query);
  const entries = catalog.data?.entries ?? NONE;
  const byRemote = useMemo(
    () =>
      new Map(
        (installed.data ?? [])
          .filter((c) => c.remote_url)
          .map((c) => [installedKey(c.remote_url ?? ""), c.id]),
      ),
    [installed.data],
  );
  const rows = useMemo(
    () =>
      filterConnectors(entries, {
        query: deferred,
        view: viewOf(view),
        access,
        sort,
      }),
    [entries, deferred, view, access, sort],
  );
  const featured = useMemo(() => featuredConnectors(entries), [entries]);
  const counts = useMemo(() => categoryCounts(entries), [entries]);
  const top: BrowseItem[] = [
    { key: "all", label: t("discover.view.all"), count: entries.length },
    {
      key: "popular",
      label: t("discover.view.popular"),
      count: Math.min(48, entries.length),
    },
    {
      key: "trending",
      label: t("discover.view.trending"),
      count: entries.filter((e) => e.trending).length,
    },
    {
      key: "verified",
      label: t("discover.view.verified"),
      count: entries.filter((e) => e.verified).length,
    },
  ];
  const filtered = deferred.trim() !== "" || view !== "all" || access !== "any";
  const clear = () => {
    setQuery("");
    setView("all");
    setAccess("any");
  };
  const targetOf = (entry: CatalogConnector): CardTarget => {
    const id = byRemote.get(installedKey(entry.remote_url));
    if (id)
      return {
        kind: "installed",
        href: `/connectors/${encodeURIComponent(id)}`,
      };
    if (manage)
      return {
        kind: "review",
        href: reviewHref("connectors", entry.id, entry.listing),
      };
    return { kind: "hub", href: `${HUB_ORIGIN}/connectors/${entry.id}` };
  };
  const card = (compact: boolean) => (entry: CatalogConnector) => (
    <CatalogCard
      key={entry.id}
      compact={compact}
      title={entry.title}
      subtitle={entry.publisher || new URL(entry.remote_url).host}
      description={entry.description}
      icon={entry.icon || undefined}
      target={targetOf(entry)}
    >
      <ConnectorFacts entry={entry} />
    </CatalogCard>
  );
  if (catalog.isError)
    return (
      <CatalogError
        error={catalog.error}
        retry={() => void catalog.refetch()}
      />
    );
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[13rem_minmax(0,1fr)] xl:gap-10">
      <Browse
        id="connectors"
        active={view}
        top={top}
        groups={groupsOf(counts, CONNECTOR_CATEGORY_GROUPS)}
        onSelect={setView}
      />
      <div className="flex min-w-0 flex-col gap-8">
        <Toolbar active={active}>
          <SearchBox
            label={t("discover.search.connectors", {
              count: entries.length || 900,
            })}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="w-full min-w-0 sm:max-w-sm"
          />
          <Select<ConnectorSort>
            label={t("discover.sort")}
            value={sort}
            onChange={setSort}
            className="w-40 shrink-0"
            options={[
              { value: "popular", text: t("discover.sort.popular") },
              { value: "name", text: t("discover.sort.name") },
            ]}
          />
          <Select<AccessChip>
            label={t("discover.access")}
            value={access}
            onChange={setAccess}
            className="w-44 shrink-0"
            options={ACCESS.map((chip) => ({
              value: chip,
              text: t(`discover.access.${chip}` as MessageKey),
            }))}
          />
        </Toolbar>
        {catalog.isPending ? (
          <Skeletons />
        ) : rows.length === 0 ? (
          <NoMatch onClear={clear} />
        ) : (
          <>
            {filtered ? null : (
              <Results
                title={t("discover.featured.connectors")}
                total={featured.length}
                compact
                rows={featured}
                render={card(true)}
                reset="featured"
              />
            )}
            <Results
              title={filtered ? undefined : t("discover.fullList")}
              shown
              total={entries.length}
              rows={rows}
              render={card(false)}
              reset={`${deferred}|${view}|${access}|${sort}`}
            />
          </>
        )}
      </div>
    </div>
  );
}

function SkillsView({ active }: { active: boolean }) {
  const t = useT();
  const catalog = useQuery(catalogSkillsQuery);
  const installed = useQuery(skillsQuery);
  const manage = useViewer().can("skills.manage");
  const [query, setQuery] = useState("");
  const [view, setView] = useState("all");
  const [chatOnly, setChatOnly] = useState(false);
  const [sort, setSort] = useState<SkillSort>("top");
  const deferred = useDeferredValue(query);
  const entries = catalog.data?.entries ?? NONE;
  const byName = useMemo(
    () =>
      new Set((installed.data ?? []).flatMap((s) => [s.name, s.alias, s.id])),
    [installed.data],
  );
  const rows = useMemo(
    () =>
      filterSkills(entries, {
        query: deferred,
        view: viewOf(view),
        chatOnly,
        sort,
      }),
    [entries, deferred, view, chatOnly, sort],
  );
  const featured = useMemo(() => featuredSkills(entries), [entries]);
  const counts = useMemo(() => categoryCounts(entries), [entries]);
  const top: BrowseItem[] = [
    { key: "all", label: t("discover.view.all"), count: entries.length },
    {
      key: "loved",
      label: t("discover.view.loved"),
      count: Math.min(48, new Set(entries.map((e) => e.repository)).size),
    },
  ];
  const filtered = deferred.trim() !== "" || view !== "all" || chatOnly;
  const clear = () => {
    setQuery("");
    setView("all");
    setChatOnly(false);
  };
  const targetOf = (entry: CatalogSkill): CardTarget => {
    if (byName.has(entry.id))
      return {
        kind: "installed",
        href: `/skills?skill=${encodeURIComponent(entry.id)}`,
      };
    if (manage)
      return {
        kind: "review",
        href: reviewHref("skills", entry.id, entry.listing),
      };
    return { kind: "hub", href: `${HUB_ORIGIN}/skills/${entry.id}` };
  };
  const card = (compact: boolean) => (entry: CatalogSkill) => (
    <CatalogCard
      key={entry.id}
      compact={compact}
      title={entry.title}
      subtitle={entry.repository}
      description={entry.description}
      icon={entry.avatar || undefined}
      target={targetOf(entry)}
    >
      <SkillFacts entry={entry} />
    </CatalogCard>
  );
  if (catalog.isError)
    return (
      <CatalogError
        error={catalog.error}
        retry={() => void catalog.refetch()}
      />
    );
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[13rem_minmax(0,1fr)] xl:gap-10">
      <Browse
        id="skills"
        active={view}
        top={top}
        groups={groupsOf(counts, SKILL_CATEGORY_GROUPS)}
        onSelect={setView}
      />
      <div className="flex min-w-0 flex-col gap-8">
        <Toolbar active={active}>
          <SearchBox
            label={t("discover.search.skills", {
              count: entries.length || 400,
            })}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="w-full min-w-0 sm:max-w-sm"
          />
          <Select<SkillSort>
            label={t("discover.sort")}
            value={sort}
            onChange={setSort}
            className="w-44 shrink-0"
            options={[
              { value: "top", text: t("discover.sort.top") },
              { value: "stars", text: t("discover.sort.stars") },
              { value: "name", text: t("discover.sort.name") },
            ]}
          />
          <button
            type="button"
            aria-pressed={chatOnly}
            className={`${CHIP} h-9 shrink-0 px-3 text-sm`}
            onClick={() => setChatOnly(!chatOnly)}
          >
            {t("discover.chatOnly")}
          </button>
        </Toolbar>
        {catalog.isPending ? (
          <Skeletons />
        ) : rows.length === 0 ? (
          <NoMatch onClear={clear} />
        ) : (
          <>
            {filtered ? null : (
              <Results
                title={t("discover.featured.skills")}
                total={featured.length}
                compact
                rows={featured}
                render={card(true)}
                reset="featured"
              />
            )}
            <Results
              title={filtered ? undefined : t("discover.fullList")}
              shown
              total={entries.length}
              rows={rows}
              render={card(false)}
              reset={`${deferred}|${view}|${chatOnly}|${sort}`}
            />
          </>
        )}
      </div>
    </div>
  );
}

function CatalogError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useT();
  return (
    <Notice
      action={
        <button
          type="button"
          className={button({ variant: "secondary", size: "xs" })}
          onClick={retry}
        >
          {t("common.retry")}
        </button>
      }
    >
      {t("discover.error")}{" "}
      <span className="text-muted">({errorText(error)})</span>
    </Notice>
  );
}

/** The hub's catalog inside the console: connectors and skills, each with the site's browse column, search, filters and cards, every card opening its review here before anything is installed. */
export function DiscoverPage() {
  const t = useT();
  const { query } = useLocation();
  const tab: Tab = query.get("tab") === "skills" ? "skills" : "connectors";
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const choose = (next: Tab) =>
    navigate(next === "connectors" ? "/discover" : "/discover?tab=skills", {
      replace: true,
      keepScroll: true,
    });
  return (
    <section aria-labelledby="page-title" className={PAGE}>
      <PageHeader title={t("discover.title")}>{t("discover.intro")}</PageHeader>
      <InBar>
        <div className="mx-auto flex w-full max-w-7xl flex-col px-5 pt-2 sm:px-8 lg:flex-row lg:items-stretch lg:gap-6 lg:px-10 lg:pt-0 2xl:px-12">
          <Tabs
            label={t("discover.tabs")}
            value={tab}
            panel="discover-panel"
            onChange={choose}
            className="shrink-0 border-b-0! lg:self-end"
            options={[
              { value: "connectors", text: t("discover.tab.connectors") },
              { value: "skills", text: t("discover.tab.skills") },
            ]}
          />
          <div
            ref={setSlot}
            className="flex min-w-0 flex-1 flex-wrap items-center gap-2 py-3 lg:flex-nowrap lg:justify-end lg:self-end lg:pt-3 lg:pb-1.5"
          />
        </div>
      </InBar>
      <div
        id="discover-panel"
        role="tabpanel"
        aria-labelledby={tabId("discover-panel", tab)}
      >
        <ToolSlot value={slot}>
          <div hidden={tab !== "connectors"}>
            <ConnectorsView active={tab === "connectors"} />
          </div>
          <div hidden={tab !== "skills"}>
            <SkillsView active={tab === "skills"} />
          </div>
        </ToolSlot>
      </div>
    </section>
  );
}
