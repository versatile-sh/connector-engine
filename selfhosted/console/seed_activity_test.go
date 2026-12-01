package console_test

import (
	"fmt"
	"math"
	"math/rand/v2"
	"strings"
	"testing"
	"time"

	"github.com/versatile-sh/connector-engine/selfhosted/console"
)

var seedActors = []struct {
	agent  string
	weight float64
}{{"claude-code", 5}, {"cursor", 3}, {"codex", 2}, {"opencode", 1}}

var seedVerbs = []struct {
	verb   string
	weight float64
}{{"list", 4}, {"search", 5}, {"create", 2}, {"update", 1.5}, {"delete", 0.4}}

func seedPick[T any](rng *rand.Rand, items []T, weight func(T) float64) T {
	var sum float64
	for _, it := range items {
		sum += weight(it)
	}
	x := rng.Float64() * sum
	for _, it := range items {
		if x -= weight(it); x < 0 {
			return it
		}
	}
	return items[len(items)-1]
}

func seedHour(rng *rand.Rand, now time.Time) time.Time {
	for {
		ago := rng.Float64() * 7 * 24
		at := now.Add(-time.Duration(ago * float64(time.Hour)))
		h := float64(at.Hour()) + float64(at.Minute())/60
		rhythm := 0.15 + math.Exp(-math.Pow((h-14)/4, 2))
		recent := 0.35 + 0.65*math.Exp(-ago/48)
		if rng.Float64() < rhythm*recent {
			return at
		}
	}
}

func seedActivity(t *testing.T, act *console.Activity, held int) {
	rng := rand.New(rand.NewPCG(7, 11))
	now := time.Now().UTC()
	total := 300 + rng.IntN(300)
	for i := range total {
		actor := seedPick(rng, seedActors, func(a struct {
			agent  string
			weight float64
		}) float64 {
			return a.weight
		})
		verb := seedPick(rng, seedVerbs, func(v struct {
			verb   string
			weight float64
		}) float64 {
			return v.weight
		})
		conn := seedConnectors[int(math.Pow(rng.Float64(), 1.6)*float64(len(seedConnectors)))]
		name := strings.ToLower(conn)
		at := seedHour(rng, now)
		ms := time.Duration(40+rng.ExpFloat64()*220) * time.Millisecond
		outcome, code := console.OutcomeOK, ""
		switch r := rng.Float64(); {
		case r < 0.06:
			outcome, code, ms = console.OutcomeError, "upstream_error", ms*4
		case r < 0.09:
			outcome, code, ms = console.OutcomeDenied, "policy_denied", time.Millisecond
		}
		act.Record(console.Capture{ID: fmt.Sprintf("%s-seed%04d", at.Format("20060102"), i), At: at, Done: at.Add(ms), Agent: actor.agent, Person: "owner", Tool: name + "__" + verb.verb + "_" + name, Outcome: outcome, Code: code})
	}
	for i := range held {
		at := now.Add(-time.Duration(2+i*7) * time.Minute)
		act.Record(console.Capture{ID: fmt.Sprintf("%s-held%02d", at.Format("20060102"), i), At: at, Agent: seedActors[i%len(seedActors)].agent, Person: "owner", Tool: strings.ToLower(seedConnectors[i]) + "__delete_" + strings.ToLower(seedConnectors[i]), Outcome: console.OutcomePending, Approval: fmt.Sprintf("seed-approval-%d", i)})
	}
	act.Flush()
}
