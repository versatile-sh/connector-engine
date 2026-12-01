package console

import (
	"context"
	"encoding/json"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"
)

const (
	catalogTTL         = time.Hour
	hubOrigin          = "https://versatile.sh"
	connectorsIndexURL = hubOrigin + "/connectors/index.json"
	connectorsBaseURL  = hubOrigin + "/connectors/"
	skillsIndexURL     = hubOrigin + "/skills/index.json"
)

type catalogFetch func(ctx context.Context, raw string) ([]byte, error)

type catalogSlot struct {
	mu   sync.Mutex
	body []byte
	at   time.Time
}

type catalogCache struct {
	fetch      catalogFetch
	connectors catalogSlot
	skills     catalogSlot
}

func reachCatalogFetch(ctx context.Context, raw string) ([]byte, error) {
	body, _, err := (Reach{}).Get(ctx, raw, maxResponseBytes, "application/json")
	return body, err
}

func (cc *catalogCache) load(ctx context.Context, slot *catalogSlot, raw string, trim func([]byte) ([]byte, error)) ([]byte, error) {
	slot.mu.Lock()
	defer slot.mu.Unlock()
	if slot.body != nil && time.Since(slot.at) < catalogTTL {
		return slot.body, nil
	}
	fresh, err := cc.refresh(context.WithoutCancel(ctx), raw, trim)
	if err != nil {
		if slot.body != nil {
			return slot.body, nil
		}
		return nil, err
	}
	slot.body, slot.at = fresh, time.Now()
	return fresh, nil
}

func (cc *catalogCache) refresh(ctx context.Context, raw string, trim func([]byte) ([]byte, error)) ([]byte, error) {
	fetch := cc.fetch
	if fetch == nil {
		fetch = reachCatalogFetch
	}
	src, err := fetch(ctx, raw)
	if err != nil {
		return nil, err
	}
	return trim(src)
}

type hubConnectorIndex struct {
	GeneratedAt string         `json:"generated_at"`
	Entries     []hubConnector `json:"entries"`
}

type hubConnector struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Title       string `json:"title"`
	Description string `json:"description"`
	Publisher   struct {
		Name string `json:"name"`
	} `json:"publisher"`
	Categories []string `json:"categories"`
	Icon       string   `json:"icon"`
	Remote     struct {
		URL       string `json:"url"`
		Transport string `json:"transport"`
	} `json:"remote"`
	Auth       string            `json:"auth"`
	Listing    string            `json:"listing"`
	Popularity float64           `json:"popularity"`
	Trending   any               `json:"trending"`
	Verified   any               `json:"verified"`
	Functions  []json.RawMessage `json:"functions"`
}

type connectorTile struct {
	ID          string   `json:"id"`
	Title       string   `json:"title"`
	Description string   `json:"description"`
	Publisher   string   `json:"publisher"`
	Categories  []string `json:"categories"`
	Icon        string   `json:"icon"`
	RemoteURL   string   `json:"remote_url"`
	Transport   string   `json:"transport"`
	Auth        string   `json:"auth"`
	Popularity  float64  `json:"popularity"`
	Trending    bool     `json:"trending"`
	Verified    bool     `json:"verified"`
	Functions   int      `json:"functions"`
	Listing     string   `json:"listing"`
}

type connectorCatalog struct {
	GeneratedAt string          `json:"generated_at"`
	Origin      string          `json:"origin"`
	Entries     []connectorTile `json:"entries"`
}

func trimConnectors(raw []byte) ([]byte, error) {
	var in hubConnectorIndex
	if err := json.Unmarshal(raw, &in); err != nil {
		return nil, err
	}
	out := connectorCatalog{GeneratedAt: in.GeneratedAt, Origin: hubOrigin, Entries: make([]connectorTile, 0, len(in.Entries))}
	for _, e := range in.Entries {
		title := e.Title
		if title == "" {
			title = e.Name
		}
		out.Entries = append(out.Entries, connectorTile{
			ID:          e.ID,
			Title:       title,
			Description: e.Description,
			Publisher:   e.Publisher.Name,
			Categories:  nonNil(e.Categories),
			Icon:        resolveHub(connectorsBaseURL, e.Icon),
			RemoteURL:   e.Remote.URL,
			Transport:   e.Remote.Transport,
			Auth:        e.Auth,
			Popularity:  e.Popularity,
			Trending:    truthy(e.Trending),
			Verified:    e.Verified != nil && e.Verified != false,
			Functions:   len(e.Functions),
			Listing:     resolveHub(connectorsBaseURL, e.Listing),
		})
	}
	return json.Marshal(out)
}

type hubSkillIndex struct {
	GeneratedAt string     `json:"generated_at"`
	Skills      []hubSkill `json:"skills"`
}

type hubSkill struct {
	ID          string  `json:"id"`
	Name        string  `json:"name"`
	Title       string  `json:"title"`
	Description string  `json:"description"`
	Category    string  `json:"category"`
	Repository  string  `json:"repository"`
	Stars       int     `json:"stars"`
	Score       float64 `json:"score"`
	Rank        int     `json:"rank"`
	License     string  `json:"license_spdx"`
	HasScripts  bool    `json:"has_scripts"`
	NeedsShell  bool    `json:"needs_shell"`
	ChatCompat  string  `json:"chat_compat"`
}

type skillTile struct {
	ID          string  `json:"id"`
	Title       string  `json:"title"`
	Description string  `json:"description"`
	Category    string  `json:"category"`
	Repository  string  `json:"repository"`
	Stars       int     `json:"stars"`
	Score       float64 `json:"score"`
	Rank        int     `json:"rank"`
	License     string  `json:"license"`
	HasScripts  bool    `json:"has_scripts"`
	NeedsShell  bool    `json:"needs_shell"`
	ChatCompat  string  `json:"chat_compat"`
	Listing     string  `json:"listing"`
	Avatar      string  `json:"avatar"`
}

type skillCatalog struct {
	GeneratedAt string      `json:"generated_at"`
	Origin      string      `json:"origin"`
	Entries     []skillTile `json:"entries"`
}

func trimSkills(raw []byte) ([]byte, error) {
	var in hubSkillIndex
	if err := json.Unmarshal(raw, &in); err != nil {
		return nil, err
	}
	out := skillCatalog{GeneratedAt: in.GeneratedAt, Origin: hubOrigin, Entries: make([]skillTile, 0, len(in.Skills))}
	for _, s := range in.Skills {
		title := s.Title
		if title == "" {
			title = s.Name
		}
		out.Entries = append(out.Entries, skillTile{
			ID:          s.ID,
			Title:       title,
			Description: s.Description,
			Category:    s.Category,
			Repository:  s.Repository,
			Stars:       s.Stars,
			Score:       s.Score,
			Rank:        s.Rank,
			License:     s.License,
			HasScripts:  s.HasScripts,
			NeedsShell:  s.NeedsShell,
			ChatCompat:  s.ChatCompat,
			Listing:     hubOrigin + "/skills/catalog/" + url.PathEscape(s.ID) + ".yaml",
			Avatar:      skillAvatar(s.Repository),
		})
	}
	return json.Marshal(out)
}

func skillAvatar(repository string) string {
	owner, _, found := strings.Cut(repository, "/")
	if !found || owner == "" {
		return ""
	}
	return hubOrigin + "/avatars/" + owner + ".png"
}

func resolveHub(base, rel string) string {
	if rel == "" {
		return ""
	}
	b, err := url.Parse(base)
	if err != nil {
		return ""
	}
	ref, err := url.Parse(rel)
	if err != nil {
		return ""
	}
	return b.ResolveReference(ref).String()
}

func truthy(v any) bool {
	switch x := v.(type) {
	case bool:
		return x
	case float64:
		return x != 0
	}
	return false
}

func (c *Console) catalogConnectors(w http.ResponseWriter, r *http.Request) {
	c.serveCatalog(w, r, &c.catalog.connectors, connectorsIndexURL, trimConnectors)
}

func (c *Console) catalogSkills(w http.ResponseWriter, r *http.Request) {
	c.serveCatalog(w, r, &c.catalog.skills, skillsIndexURL, trimSkills)
}

func (c *Console) serveCatalog(w http.ResponseWriter, r *http.Request, slot *catalogSlot, raw string, trim func([]byte) ([]byte, error)) {
	body, err := c.catalog.load(r.Context(), slot, raw, trim)
	if err != nil {
		c.logger().Warn("hub catalog", "url", raw, "error", err)
		writeError(w, http.StatusBadGateway, "the hub catalog is unavailable; try again shortly")
		return
	}
	h := w.Header()
	h.Set("Content-Type", "application/json")
	h.Set("Cache-Control", "private, max-age=300")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(body)
}
