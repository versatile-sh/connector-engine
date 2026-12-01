package console

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

const catalogConnectorsFixture = `{
 "version": 1,
 "generated_at": "2026-11-19T19:35:50Z",
 "entries": [
  {"id": "8am-mycase", "name": "com.8am/8am-mycase", "title": "8am MyCase", "description": "Look up matters.",
   "publisher": {"name": "8am", "url": "https://8am.com/"}, "categories": ["legal"], "icon": "icons/8am-mycase.png",
   "homepage": "https://mcp.mycase.com/docs", "remote": {"url": "https://mcp.mycase.com/mcp", "transport": "streamable-http"},
   "auth": "oauth", "listing": "listings/8am-mycase.yaml", "popularity": 12361, "trending": true, "trust_level": "unreviewed",
   "verified": {"at": "2026-11-20", "by": "versatile"}, "functions": [{"name": "a", "class": "read"}, {"name": "b", "class": "write"}, {"name": "c", "class": "read"}]},
  {"id": "bare", "name": "com.bare/bare", "title": "", "description": "No icon.", "publisher": {"name": "bare"},
   "categories": null, "icon": null, "remote": {"url": "https://bare.example/mcp", "transport": "sse"}, "auth": "none",
   "listing": "listings/bare.yaml", "popularity": 0, "trending": false, "verified": null, "functions": []}
 ]
}`

const catalogSkillsFixture = `{
 "version": 2,
 "generated_at": "2026-11-21T13:28:34Z",
 "skills": [
  {"id": "json-canvas", "name": "json-canvas", "title": "JSON Canvas", "description": "Canvas files.", "category": "creative",
   "repository": "obsidianmd/obsidian-skills", "stars": 53256, "license_spdx": "MIT", "redistributable": true, "has_scripts": false,
   "files_count": 2, "score": 0.9437, "rank": 1, "alternates_count": 9, "needs_shell": false, "chat_compat": "full"}
 ]
}`

func fixedFetch(body string) catalogFetch {
	return func(context.Context, string) ([]byte, error) { return []byte(body), nil }
}

func trimmedConnectors(t *testing.T) connectorCatalog {
	t.Helper()
	out, err := trimConnectors([]byte(catalogConnectorsFixture))
	if err != nil {
		t.Fatal(err)
	}
	var got connectorCatalog
	if err := json.Unmarshal(out, &got); err != nil {
		t.Fatal(err)
	}
	return got
}

func TestCatalogConnectorsTrimsToTilesAndResolvesURLs(t *testing.T) {
	got := trimmedConnectors(t)
	if got.Origin != "https://versatile.sh" || got.GeneratedAt != "2026-11-19T19:35:50Z" || len(got.Entries) != 2 {
		t.Fatalf("envelope = %+v", got)
	}
	first := got.Entries[0]
	want := connectorTile{
		ID: "8am-mycase", Title: "8am MyCase", Description: "Look up matters.", Publisher: "8am", Categories: []string{"legal"},
		Icon: "https://versatile.sh/connectors/icons/8am-mycase.png", RemoteURL: "https://mcp.mycase.com/mcp", Transport: "streamable-http",
		Auth: "oauth", Popularity: 12361, Trending: true, Verified: true, Functions: 3,
		Listing: "https://versatile.sh/connectors/listings/8am-mycase.yaml",
	}
	if first.ID != want.ID || first.Title != want.Title || first.Icon != want.Icon || first.Listing != want.Listing ||
		first.Publisher != want.Publisher || first.RemoteURL != want.RemoteURL || first.Transport != want.Transport ||
		first.Auth != want.Auth || first.Popularity != want.Popularity || !first.Trending || !first.Verified ||
		first.Functions != 3 || !slices.Equal(first.Categories, want.Categories) || first.Description != want.Description {
		t.Fatalf("first tile = %+v, want %+v", first, want)
	}
}

func TestCatalogConnectorsFallsBackAndKeepsEmptyValuesEmpty(t *testing.T) {
	bare := trimmedConnectors(t).Entries[1]
	if bare.Title != "com.bare/bare" {
		t.Fatalf("title = %q, want the name", bare.Title)
	}
	if bare.Icon != "" || bare.Verified || bare.Trending || bare.Functions != 0 {
		t.Fatalf("bare tile = %+v", bare)
	}
	if bare.Categories == nil {
		t.Fatal("categories is null, want an empty array")
	}
}

func TestCatalogConnectorsDropsTheFieldsTheConsoleDoesNotShow(t *testing.T) {
	out, err := trimConnectors([]byte(catalogConnectorsFixture))
	if err != nil {
		t.Fatal(err)
	}
	for _, key := range []string{"trust_level", "homepage", "\"class\""} {
		if strings.Contains(string(out), key) {
			t.Errorf("trimmed output still carries %s", key)
		}
	}
}

func TestCatalogEmptyIndexIsAnEmptyArray(t *testing.T) {
	out, err := trimConnectors([]byte(`{"generated_at":"x","entries":null}`))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(out), `"entries":[]`) {
		t.Fatalf("entries is not an empty array: %s", out)
	}
	out, err = trimSkills([]byte(`{"generated_at":"x"}`))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(out), `"entries":[]`) {
		t.Fatalf("skills entries is not an empty array: %s", out)
	}
}

func TestCatalogSkillsTrimsAndBuildsAvatarAndListing(t *testing.T) {
	out, err := trimSkills([]byte(catalogSkillsFixture))
	if err != nil {
		t.Fatal(err)
	}
	var got skillCatalog
	if err := json.Unmarshal(out, &got); err != nil {
		t.Fatal(err)
	}
	s := got.Entries[0]
	if s.Listing != "https://versatile.sh/skills/catalog/json-canvas.yaml" || s.Avatar != "https://versatile.sh/avatars/obsidianmd.png" ||
		s.License != "MIT" || s.Stars != 53256 || s.Rank != 1 || s.Score != 0.9437 || s.ChatCompat != "full" || s.Title != "JSON Canvas" {
		t.Fatalf("skill tile = %+v", s)
	}
	if strings.Contains(string(out), "redistributable") || strings.Contains(string(out), "files_count") {
		t.Fatalf("trimmed skills still carry source-only fields: %s", out)
	}
}

func TestCatalogSkillAvatarNeedsAnOwner(t *testing.T) {
	if got := skillAvatar("solo"); got != "" {
		t.Fatalf("avatar for a repository without owner = %q", got)
	}
}

func TestCatalogServesAStaleCopyWhenTheHubFails(t *testing.T) {
	cc := &catalogCache{fetch: fixedFetch(catalogSkillsFixture)}
	fresh, err := cc.load(context.Background(), &cc.skills, skillsIndexURL, trimSkills)
	if err != nil {
		t.Fatal(err)
	}
	cc.skills.at = time.Now().Add(-2 * catalogTTL)
	cc.fetch = func(context.Context, string) ([]byte, error) { return nil, errors.New("hub down") }
	stale, err := cc.load(context.Background(), &cc.skills, skillsIndexURL, trimSkills)
	if err != nil {
		t.Fatalf("a stale copy was refused: %v", err)
	}
	if string(stale) != string(fresh) {
		t.Fatal("the stale copy differs from the last good one")
	}
}

func TestCatalogRefusesWhenTheHubFailsWithoutACopy(t *testing.T) {
	cc := &catalogCache{fetch: func(context.Context, string) ([]byte, error) { return nil, errors.New("hub down") }}
	if _, err := cc.load(context.Background(), &cc.connectors, connectorsIndexURL, trimConnectors); err == nil {
		t.Fatal("a failed first fetch returned a body")
	}
}

func TestCatalogFetchesOnceUnderConcurrentFirstRequests(t *testing.T) {
	var calls atomic.Int32
	cc := &catalogCache{fetch: func(context.Context, string) ([]byte, error) {
		calls.Add(1)
		time.Sleep(20 * time.Millisecond)
		return []byte(catalogConnectorsFixture), nil
	}}
	var wg sync.WaitGroup
	for range 20 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, err := cc.load(context.Background(), &cc.connectors, connectorsIndexURL, trimConnectors); err != nil {
				t.Error(err)
			}
		}()
	}
	wg.Wait()
	if n := calls.Load(); n != 1 {
		t.Fatalf("the hub was fetched %d times, want 1", n)
	}
}

func TestCatalogCachedCopyIsNotFetchedAgainWithinTheTTL(t *testing.T) {
	var calls atomic.Int32
	cc := &catalogCache{fetch: func(context.Context, string) ([]byte, error) {
		calls.Add(1)
		return []byte(catalogSkillsFixture), nil
	}}
	for range 3 {
		if _, err := cc.load(context.Background(), &cc.skills, skillsIndexURL, trimSkills); err != nil {
			t.Fatal(err)
		}
	}
	if n := calls.Load(); n != 1 {
		t.Fatalf("the hub was fetched %d times, want 1", n)
	}
}
