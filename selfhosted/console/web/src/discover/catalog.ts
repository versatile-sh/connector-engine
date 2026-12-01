/** A connector as the catalog server returns it. */
export type CatalogConnector = {
  id: string;
  title: string;
  description: string;
  publisher: string;
  categories: string[];
  icon: string;
  remote_url: string;
  transport: string;
  auth: string;
  popularity: number;
  trending: boolean;
  verified: boolean;
  functions: number;
  listing: string;
};

/** A skill as the catalog server returns it. */
export type CatalogSkill = {
  id: string;
  title: string;
  description: string;
  category: string;
  repository: string;
  stars: number;
  score: number;
  rank: number;
  license: string;
  has_scripts: boolean;
  needs_shell: boolean;
  chat_compat: string;
  listing: string;
  avatar: string;
};

/** A catalog document: the entries of one kind with the time and origin they were generated from. */
export type Catalog<T> = { generated_at: string; origin: string; entries: T[] };

/** Display name of each category slug, shared by connectors and skills. */
export const CONNECTOR_CATEGORIES: Readonly<Record<string, string>> = {
  "ai-ml": "AI & machine learning",
  backend: "Backend",
  "code-review": "Code review",
  "commerce-shopping": "Commerce & shopping",
  communication: "Communication",
  "consumer-health": "Consumer health",
  creative: "Creative",
  "data-analytics": "Data & analytics",
  design: "Design",
  "developer-tools": "Developer tools",
  devops: "DevOps",
  documentation: "Documentation",
  education: "Education",
  "financial-services": "Financial services",
  frontend: "Frontend",
  "health-life-sciences": "Health & life sciences",
  healthcare: "Healthcare",
  legal: "Legal",
  "media-entertainment": "Media & entertainment",
  nonprofit: "Nonprofit",
  other: "Other",
  productivity: "Productivity",
  "sales-and-marketing": "Sales & marketing",
  security: "Security",
  testing: "Testing",
  travel: "Travel",
};

/** A heading of the side list and the category slugs under it, in reading order. */
export type CategoryGroup = { id: string; label: string; slugs: readonly string[] };

/** The connector side list's headings: work, business, health, then everything else. */
export const CONNECTOR_CATEGORY_GROUPS: readonly CategoryGroup[] = [
  { id: "work", label: "Work", slugs: ["productivity", "communication", "developer-tools", "data-analytics"] },
  { id: "business", label: "Business", slugs: ["sales-and-marketing", "financial-services", "commerce-shopping", "legal"] },
  { id: "health", label: "Health", slugs: ["health-life-sciences", "consumer-health", "healthcare"] },
  { id: "more", label: "More", slugs: ["creative", "education", "media-entertainment", "travel", "nonprofit", "other"] },
];

/** The skill side list's headings: engineering first, then data, work and the rest. */
export const SKILL_CATEGORY_GROUPS: readonly CategoryGroup[] = [
  { id: "engineering", label: "Engineering", slugs: ["developer-tools", "frontend", "backend", "testing", "code-review", "devops", "security", "documentation"] },
  { id: "data", label: "Data & AI", slugs: ["ai-ml", "data-analytics"] },
  { id: "work", label: "Work", slugs: ["productivity", "sales-and-marketing", "financial-services", "legal"] },
  { id: "more", label: "More", slugs: ["creative", "design", "education", "health-life-sciences", "other"] },
];

/** The connector view: every connector, the most used, the trending ones, the verified ones, or one category. */
export type ConnectorView = "all" | "popular" | "trending" | "verified" | { category: string };

/** The skill view: every skill, the most loved, or one category. */
export type SkillView = "all" | "loved" | { category: string };

/** The access chip: any access, or one `auth` value of a connector. */
export type AccessChip = "any" | "oauth" | "api_key" | "none" | "unknown";

/** The connector sort: most used first, or by title. */
export type ConnectorSort = "popular" | "name";

/** The skill sort: best ranked first, most stars first, or by title. */
export type SkillSort = "top" | "stars" | "name";

/** The filters of a connector list. */
export type ConnectorFilter = { query: string; view: ConnectorView; access: AccessChip; sort: ConnectorSort };

/** The filters of a skill list. */
export type SkillFilter = { query: string; view: SkillView; chatOnly: boolean; sort: SkillSort };

const POPULAR_COUNT = 48;
const LOVED_COUNT = 48;
const FEATURED_COUNT = 12;

/** A category's display name, falling back to its slug made readable. */
export function categoryLabel(slug: string): string {
  return Object.hasOwn(CONNECTOR_CATEGORIES, slug) ? (CONNECTOR_CATEGORIES[slug] ?? slug) : slug.replace(/-/g, " ");
}

/** The side list's groups holding only the categories in use; a category no group names joins the last group. */
export function categoryGroups(present: readonly string[], groups: readonly CategoryGroup[] = CONNECTOR_CATEGORY_GROUPS): readonly CategoryGroup[] {
  const named = new Set(groups.flatMap((group) => [...group.slugs]));
  const unnamed = present.filter((slug) => !named.has(slug));
  return groups
    .map((group, index) => ({
      ...group,
      slugs: [...group.slugs.filter((slug) => present.includes(slug)), ...(index === groups.length - 1 ? unnamed : [])],
    }))
    .filter((group) => group.slugs.length > 0);
}

const fold = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Whether every word of the query appears in the haystack, ignoring case and accents. */
export function matches(haystack: string, query: string): boolean {
  const text = fold(haystack);
  return fold(query).split(/\s+/).filter(Boolean).every((word) => text.includes(word));
}

const byPopularity = (entries: readonly CatalogConnector[]): CatalogConnector[] => [...entries].sort((a, b) => b.popularity - a.popularity);

const byTitle = (a: { title: string }, b: { title: string }): number => a.title.localeCompare(b.title);

const byRank = (a: CatalogSkill, b: CatalogSkill): number => a.rank - b.rank;

function connectorPool(entries: readonly CatalogConnector[], view: ConnectorView): readonly CatalogConnector[] {
  if (view === "popular") return byPopularity(entries).slice(0, POPULAR_COUNT);
  if (view === "trending") return entries.filter((entry) => entry.trending);
  if (view === "verified") return entries.filter((entry) => entry.verified);
  if (typeof view === "object") return entries.filter((entry) => entry.categories.includes(view.category));
  return entries;
}

/** The connectors that pass the view, access chip and query, sorted by the chosen order. */
export function filterConnectors(entries: readonly CatalogConnector[], { query, view, access, sort }: ConnectorFilter): CatalogConnector[] {
  const found = connectorPool(entries, view).filter(
    (entry) =>
      (access === "any" || entry.auth === access) &&
      matches(`${entry.title} ${entry.publisher} ${entry.description} ${entry.categories.map(categoryLabel).join(" ")}`, query),
  );
  return sort === "name" ? found.sort(byTitle) : byPopularity(found);
}

/** The most loved skills: the best ranked skill of each repository, in rank order. */
function lovedSkills(entries: readonly CatalogSkill[]): CatalogSkill[] {
  const seen = new Set<string>();
  return [...entries]
    .sort(byRank)
    .filter((entry) => {
      if (seen.has(entry.repository)) return false;
      seen.add(entry.repository);
      return true;
    })
    .slice(0, LOVED_COUNT);
}

/** The skills that pass the view, chat filter and query, sorted by the chosen order. */
export function filterSkills(entries: readonly CatalogSkill[], { query, view, chatOnly, sort }: SkillFilter): CatalogSkill[] {
  const pool = view === "loved" ? lovedSkills(entries) : typeof view === "object" ? entries.filter((entry) => entry.category === view.category) : entries;
  const found = pool.filter(
    (entry) =>
      (!chatOnly || entry.chat_compat !== "no") &&
      matches(`${entry.title} ${entry.repository} ${entry.description} ${categoryLabel(entry.category)}`, query),
  );
  if (sort === "stars") return found.sort((a, b) => b.stars - a.stars);
  if (sort === "name") return found.sort(byTitle);
  return found.sort(byRank);
}

/** The connectors the site features first: the most used ones. */
export function featuredConnectors(entries: readonly CatalogConnector[], n: number = FEATURED_COUNT): CatalogConnector[] {
  return byPopularity(entries).slice(0, n);
}

/** The skills the site features first: the most loved ones. */
export function featuredSkills(entries: readonly CatalogSkill[], n: number = FEATURED_COUNT): CatalogSkill[] {
  return lovedSkills(entries).slice(0, n);
}

/** How many entries each category slug has, counted over connectors' `categories` or skills' `category`. */
export function categoryCounts(entries: readonly (CatalogConnector | CatalogSkill)[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    for (const slug of "categories" in entry ? entry.categories : [entry.category]) counts.set(slug, (counts.get(slug) ?? 0) + 1);
  }
  return counts;
}

/** A remote URL normalized for comparison: lowercase host, no query, hash or trailing slash. */
export function installedKey(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.search = "";
    parsed.hash = "";
    return parsed.toString().replace(/\/+$/, "");
  } catch {
    return url.replace(/[?#].*$/, "").replace(/\/+$/, "");
  }
}

/** Whether a connector is already in the visitor's gateway; the set holds `installedKey` values. */
export function isInstalledConnector(entry: CatalogConnector, installedRemoteUrls: Set<string>): boolean {
  const key = installedKey(entry.remote_url);
  return key !== "" && installedRemoteUrls.has(key);
}

/** A star count in short form (`950`, `1.5k`, `18k`). */
export function formatStars(n: number): string {
  if (n < 1000) return String(n);
  return `${(n / 1000).toFixed(n < 10000 ? 1 : 0).replace(/\.0$/, "")}k`;
}
