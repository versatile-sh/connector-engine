Closes #

## Summary

What changes and why, in a paragraph.

## Evidence

Before and after, with the commands you ran. Say what you did not verify.

## Checklist

- [ ] `mise run check` passes locally
- [ ] `go test -race -short ./...` and `golangci-lint run` pass
- [ ] Web changes: `npm run lint`, `npm run typecheck` and `npm test` pass in the console web dir
- [ ] A fix ships the test that fails without it
- [ ] Docs are updated where behaviour changed
- [ ] No secrets, personal paths or host names in the diff
