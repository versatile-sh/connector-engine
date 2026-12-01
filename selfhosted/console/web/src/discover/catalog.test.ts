import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  categoryCounts,
  categoryGroups,
  featuredConnectors,
  featuredSkills,
  filterConnectors,
  filterSkills,
  formatStars,
  installedKey,
  isInstalledConnector,
  matches,
  SKILL_CATEGORY_GROUPS,
  type CatalogConnector,
  type CatalogSkill,
} from "./catalog.ts";

const connector = (over: Partial<CatalogConnector> & Pick<CatalogConnector, "id">): CatalogConnector => ({
  title: "",
  description: "",
  publisher: "",
  categories: [],
  icon: "",
  remote_url: `https://${over.id}.example.com/mcp`,
  transport: "http",
  auth: "none",
  popularity: 0,
  trending: false,
  verified: false,
  functions: 0,
  listing: "",
  ...over,
});

const skill = (over: Partial<CatalogSkill> & Pick<CatalogSkill, "id">): CatalogSkill => ({
  title: "",
  description: "",
  category: "other",
  repository: over.id,
  stars: 0,
  score: 0,
  rank: 0,
  license: "MIT",
  has_scripts: false,
  needs_shell: false,
  chat_compat: "full",
  listing: "",
  avatar: "",
  ...over,
});

const noFilter = { query: "", view: "all", access: "any", sort: "popular" } as const;

describe("matches", () => {
  describe("when the query has several words", () => {
    it("matches when every word appears in any order", () => {
      assert.equal(matches("Acme Calendar sync for teams", "teams calendar"), true);
    });

    it("does not match when one word is missing", () => {
      assert.equal(matches("Acme Calendar sync", "calendar billing"), false);
    });
  });

  describe("when the accents or case differ", () => {
    it("matches an unaccented query against an accented haystack", () => {
      assert.equal(matches("Gestão de Clientes", "gestao CLIENTES"), true);
    });

    it("matches an accented query against an unaccented haystack", () => {
      assert.equal(matches("cafe shop", "café"), true);
    });
  });

  describe("when the query is blank", () => {
    it("matches everything", () => {
      assert.equal(matches("anything", "   "), true);
    });
  });
});

describe("filterConnectors", () => {
  const github = connector({ id: "github", title: "GitHub", publisher: "GitHub", description: "Repos and issues", categories: ["developer-tools"], popularity: 90, verified: true, auth: "oauth" });
  const notion = connector({ id: "notion", title: "Notion", publisher: "Notion Labs", description: "Pages and databases", categories: ["productivity"], popularity: 40, trending: true, auth: "api_key" });
  const gestao = connector({ id: "gestao", title: "Gestão", publisher: "Acme", description: "Contas a pagar", categories: ["financial-services"], popularity: 10, auth: "none" });
  const all = [notion, gestao, github];

  describe("when the query matches a category label", () => {
    it("finds the connector in that category", () => {
      assert.deepEqual(filterConnectors(all, { ...noFilter, query: "developer tools" }).map((entry) => entry.id), ["github"]);
    });
  });

  describe("when the query is accent-insensitive", () => {
    it("finds the accented title with a plain word", () => {
      assert.deepEqual(filterConnectors(all, { ...noFilter, query: "gestao" }).map((entry) => entry.id), ["gestao"]);
    });
  });

  describe("when the view is popular", () => {
    it("keeps only the 48 most used", () => {
      const many = Array.from({ length: 60 }, (_, index) => connector({ id: `c${index}`, title: `C${index}`, popularity: index }));
      const shown = filterConnectors(many, { ...noFilter, view: "popular" });
      assert.equal(shown.length, 48);
      assert.equal(shown[0]?.popularity, 59);
      assert.equal(shown.at(-1)?.popularity, 12);
    });
  });

  describe("when the view is trending", () => {
    it("keeps only the trending connectors", () => {
      assert.deepEqual(filterConnectors(all, { ...noFilter, view: "trending" }).map((entry) => entry.id), ["notion"]);
    });
  });

  describe("when the view is verified", () => {
    it("keeps only the verified connectors", () => {
      assert.deepEqual(filterConnectors(all, { ...noFilter, view: "verified" }).map((entry) => entry.id), ["github"]);
    });
  });

  describe("when the view is one category", () => {
    it("keeps only the connectors that list it", () => {
      assert.deepEqual(filterConnectors(all, { ...noFilter, view: { category: "productivity" } }).map((entry) => entry.id), ["notion"]);
    });
  });

  describe("when an access chip is chosen", () => {
    it("keeps only the connectors that need that access", () => {
      assert.deepEqual(filterConnectors(all, { ...noFilter, access: "oauth" }).map((entry) => entry.id), ["github"]);
    });
  });

  describe("when the sort is popular", () => {
    it("lists the most used first", () => {
      assert.deepEqual(filterConnectors(all, { ...noFilter, sort: "popular" }).map((entry) => entry.id), ["github", "notion", "gestao"]);
    });
  });

  describe("when the sort is name", () => {
    it("lists the titles A to Z, ignoring accents", () => {
      assert.deepEqual(filterConnectors(all, { ...noFilter, sort: "name" }).map((entry) => entry.id), ["gestao", "github", "notion"]);
    });
  });
});

describe("filterSkills", () => {
  const top = skill({ id: "top", title: "Planner", repository: "acme", category: "productivity", stars: 100, rank: 1, chat_compat: "full" });
  const starry = skill({ id: "starry", title: "Reviewer", repository: "bolt", category: "code-review", stars: 9000, rank: 3, chat_compat: "no" });
  const plain = skill({ id: "plain", title: "Deployer", repository: "cloud", category: "devops", stars: 500, rank: 2, chat_compat: "instructions" });
  const all = [starry, plain, top];
  const base = { query: "", view: "all", chatOnly: false, sort: "top" } as const;

  describe("when the sort is top", () => {
    it("lists the best ranked first", () => {
      assert.deepEqual(filterSkills(all, base).map((entry) => entry.id), ["top", "plain", "starry"]);
    });
  });

  describe("when the sort is stars", () => {
    it("lists the most starred first", () => {
      assert.deepEqual(filterSkills(all, { ...base, sort: "stars" }).map((entry) => entry.id), ["starry", "plain", "top"]);
    });
  });

  describe("when the sort is name", () => {
    it("lists the titles A to Z", () => {
      assert.deepEqual(filterSkills(all, { ...base, sort: "name" }).map((entry) => entry.id), ["plain", "top", "starry"]);
    });
  });

  describe("when only chat-compatible skills are wanted", () => {
    it("drops the skills that do not work in chat", () => {
      assert.deepEqual(filterSkills(all, { ...base, chatOnly: true }).map((entry) => entry.id), ["top", "plain"]);
    });
  });

  describe("when the view is loved", () => {
    it("keeps the best ranked skill of each repository", () => {
      const repeated = [...all, skill({ id: "top-2", title: "Planner Two", repository: "acme", rank: 9 })];
      assert.deepEqual(filterSkills(repeated, { ...base, view: "loved" }).map((entry) => entry.id), ["top", "plain", "starry"]);
    });
  });

  describe("when the view is one category", () => {
    it("keeps only the skills of that category", () => {
      assert.deepEqual(filterSkills(all, { ...base, view: { category: "devops" } }).map((entry) => entry.id), ["plain"]);
    });
  });
});

describe("installedKey", () => {
  describe("when the URLs differ only in host case, slash, query or hash", () => {
    it("normalizes both to one key", () => {
      assert.equal(installedKey("HTTPS://Mail.Example.com/mcp/?token=x#top"), "https://mail.example.com/mcp");
    });
  });

  describe("when the URL is a bare origin with a trailing slash", () => {
    it("drops the trailing slash", () => {
      assert.equal(installedKey("https://example.com/"), "https://example.com");
    });
  });
});

describe("isInstalledConnector", () => {
  describe("when the connector's remote URL is in the installed set", () => {
    it("reports it installed", () => {
      const entry = connector({ id: "mail", remote_url: "https://Mail.example.com/mcp/" });
      assert.equal(isInstalledConnector(entry, new Set([installedKey("https://mail.example.com/mcp")])), true);
    });
  });

  describe("when the connector's remote URL is not in the installed set", () => {
    it("reports it not installed", () => {
      assert.equal(isInstalledConnector(connector({ id: "mail" }), new Set()), false);
    });
  });
});

describe("featuredConnectors", () => {
  describe("when more connectors exist than the count", () => {
    it("picks the most used ones first", () => {
      const entries = [connector({ id: "low", popularity: 1 }), connector({ id: "high", popularity: 9 }), connector({ id: "mid", popularity: 5 })];
      assert.deepEqual(featuredConnectors(entries, 2).map((entry) => entry.id), ["high", "mid"]);
    });
  });

  describe("when no count is given", () => {
    it("picks twelve", () => {
      const entries = Array.from({ length: 20 }, (_, index) => connector({ id: `c${index}`, popularity: index }));
      assert.equal(featuredConnectors(entries).length, 12);
    });
  });
});

describe("featuredSkills", () => {
  describe("when a repository has several skills", () => {
    it("picks one skill per repository in rank order", () => {
      const entries = [
        skill({ id: "a2", repository: "a", rank: 2 }),
        skill({ id: "b1", repository: "b", rank: 1 }),
        skill({ id: "a1", repository: "a", rank: 0 }),
      ];
      assert.deepEqual(featuredSkills(entries, 5).map((entry) => entry.id), ["a1", "b1"]);
    });
  });
});

describe("categoryCounts", () => {
  describe("when connectors list several categories", () => {
    it("counts each category once per connector that lists it", () => {
      const entries = [connector({ id: "x", categories: ["design", "frontend"] }), connector({ id: "y", categories: ["design"] })];
      assert.deepEqual(Object.fromEntries(categoryCounts(entries)), { design: 2, frontend: 1 });
    });
  });

  describe("when skills have one category each", () => {
    it("counts each category", () => {
      assert.deepEqual(Object.fromEntries(categoryCounts([skill({ id: "s", category: "legal" }), skill({ id: "t", category: "legal" })])), { legal: 2 });
    });
  });
});

describe("categoryGroups", () => {
  describe("when a category belongs to no group", () => {
    it("joins the last group", () => {
      const groups = categoryGroups(["travel", "mystery"]);
      assert.deepEqual(groups.at(-1)?.slugs, ["travel", "mystery"]);
    });
  });

  describe("when the skill groups are used", () => {
    it("drops the groups with no category in use", () => {
      assert.deepEqual(categoryGroups(["legal"], SKILL_CATEGORY_GROUPS).map((group) => group.id), ["work"]);
    });
  });
});

describe("formatStars", () => {
  describe("when the count is under a thousand", () => {
    it("prints it whole", () => {
      assert.equal(formatStars(950), "950");
    });
  });

  describe("when the count is in the thousands", () => {
    it("prints one decimal below ten thousand and none above, dropping a trailing zero", () => {
      assert.deepEqual([formatStars(1500), formatStars(1000), formatStars(18000)], ["1.5k", "1k", "18k"]);
    });
  });
});
