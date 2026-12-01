import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { opensPalette, paletteGroups, stepPalette, type PaletteItem } from "./palette.ts";

const item = (kind: PaletteItem["kind"], title: string, extra = ""): PaletteItem => ({ id: `${kind}:${title}`, kind, title, hint: "", href: "/", text: `${title} ${extra}` });

const items: PaletteItem[] = [
  item("page", "Dashboard"),
  item("page", "Connectors"),
  item("connector", "GitHub", "issues pull requests"),
  item("skill", "Résumé writer"),
  item("catalog", "Notion", "notes"),
  item("catalog", "Linear", "issues"),
];

describe("paletteGroups", () => {
  describe("when the query is empty", () => {
    test("shows pages and installed items, never the catalog", () => {
      assert.deepEqual(
        paletteGroups(items, "").map((group) => group.kind),
        ["page", "connector", "skill"],
      );
    });
  });

  describe("when the query matches across kinds", () => {
    test("keeps the kind order and drops empty groups", () => {
      const groups = paletteGroups(items, "issues");
      assert.deepEqual(
        groups.map((group) => [group.kind, group.items.map((row) => row.title)]),
        [
          ["connector", ["GitHub"]],
          ["catalog", ["Linear"]],
        ],
      );
    });
  });

  describe("when the query has no accents", () => {
    test("matches accented titles", () => {
      assert.deepEqual(
        paletteGroups(items, "resume").flatMap((group) => group.items.map((row) => row.title)),
        ["Résumé writer"],
      );
    });
  });

  describe("when a title starts with the query", () => {
    test("ranks it before one that only contains it", () => {
      const rows = [item("catalog", "Open Notion"), item("catalog", "Notion")];
      assert.deepEqual(
        paletteGroups(rows, "notion")[0]?.items.map((row) => row.title),
        ["Notion", "Open Notion"],
      );
    });
  });

  describe("when a group has more rows than its cap", () => {
    test("shows only the cap", () => {
      const many = Array.from({ length: 20 }, (_, n) => item("catalog", `Tool ${n}`));
      assert.equal(paletteGroups(many, "tool")[0]?.items.length, 8);
    });
  });
});

describe("stepPalette", () => {
  test("wraps down from the last row to the first", () => {
    assert.equal(stepPalette("ArrowDown", 2, 3), 0);
  });

  test("wraps up from the first row to the last", () => {
    assert.equal(stepPalette("ArrowUp", 0, 3), 2);
  });

  test("jumps to the ends on Home and End", () => {
    assert.equal(stepPalette("Home", 2, 3), 0);
    assert.equal(stepPalette("End", 0, 3), 2);
  });

  test("ignores other keys and empty lists", () => {
    assert.equal(stepPalette("a", 0, 3), undefined);
    assert.equal(stepPalette("ArrowDown", 0, 0), undefined);
  });
});

describe("opensPalette", () => {
  const press = (key: string, mods: Partial<Record<"metaKey" | "ctrlKey" | "altKey" | "shiftKey", boolean>>) => ({ key, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, ...mods });

  test("opens on Ctrl+K and Cmd+K", () => {
    assert.equal(opensPalette(press("k", { ctrlKey: true })), true);
    assert.equal(opensPalette(press("K", { metaKey: true })), true);
  });

  test("does not open on K alone or with Shift", () => {
    assert.equal(opensPalette(press("k", {})), false);
    assert.equal(opensPalette(press("k", { ctrlKey: true, shiftKey: true })), false);
  });
});
