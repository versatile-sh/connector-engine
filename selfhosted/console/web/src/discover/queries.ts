import { queryOptions } from "@tanstack/react-query";
import { api } from "../api";
import { HUB_ORIGIN } from "../hub";
import type { Catalog, CatalogConnector, CatalogSkill } from "./catalog";

const CATALOG_STALE_MS = 10 * 60_000;

/** The hub's connector catalog, read through the console when Discover opens. */
export const catalogConnectorsQuery = queryOptions({
  queryKey: ["catalog", "connectors"],
  queryFn: () => api<Catalog<CatalogConnector>>("GET", "/api/catalog/connectors"),
  staleTime: CATALOG_STALE_MS,
});

/** The hub's skill catalog, read through the console when Discover opens. */
export const catalogSkillsQuery = queryOptions({
  queryKey: ["catalog", "skills"],
  queryFn: () => api<Catalog<CatalogSkill>>("GET", "/api/catalog/skills"),
  staleTime: CATALOG_STALE_MS,
});

/** The install-link review of a catalog entry, opened inside the console. */
export const reviewHref = (kind: "connectors" | "skills", id: string, listing: string) =>
  `/import?${new URLSearchParams({ listing, page: `${HUB_ORIGIN}/${kind}/${id}` }).toString()}`;
