# AGENTS.md — Story Room (`bb-plugin-story-room`)

> Structural map for AI agents. Keep it factual; update it when the project structure changes. Details live in [`.ai-factory/DESCRIPTION.md`](.ai-factory/DESCRIPTION.md).

## Project Overview

BB writers'-room panel ("Сценарная") over a story repository: displays stories, texts, canon, background command runs, role-model settings, and linked visible/hidden BB agent threads. All story data comes from the story repo's own `tools/story/room.ts`.

## Tech Stack

- **Programming language:** TypeScript 5.7 (strict, ESM)
- **Framework:** BB Plugin SDK (`@get-bb/plugin-sdk` 0.6.49; engines `bb >=0.46`, `bbPluginSdk >=0.6.49`), React 19 (via BB), Radix UI, Sonner
- **Validation:** Zod 4 (`rpcContract`, `hostContract`)
- **Storage:** none of its own; plugin settings + the external story repo (no database, no ORM)
- **Tests:** Node `node:test` (`npm test` via `tsx`) + `@get-bb/plugin-sdk/testing` (`createFakePluginHost`)

## Project Structure

```text
bb-plugin-story-room/
├── server.ts             # BB server entry: settings, bb.agents.configure scope, rpcContract, host relay, thread spawning
├── app.tsx               # BB app entry: panel at /plugins/story-room/story + agent-model settings
├── host.ts               # BB host entry: runs node tools/story/room.ts in the story repo
├── contract.ts           # hostContract + ROOM_COMMANDS allowlist
├── types.ts              # Read-only story DTO types
├── src/modules/scope/    # Session scope matcher restricting the story-room skill to the configured story repo
├── tests/                # Node test suite (scope matcher + server agent configuration)
├── app.css               # Panel styles
├── components/ui/, hooks/, lib/  # Shared Radix/Tailwind UI kit
├── assets/icon.svg       # Plugin icon
├── skills/story-room/    # Agent skill shipped with the plugin
└── .ai-factory/          # AI Factory context (description, architecture, rules, config)
```

## Key Entry Points

| File | Purpose |
| --- | --- |
| `server.ts` | Settings (`repo`, `host`, `project`), `rpcContract` (`tree`, `read`, `canon`, `brief`, `run`, `runs`, `log`, `chat`, `worker`, `models`, `models_set`, `chats`), and `bb.sdk.threads.spawn` orchestration |
| `app.tsx` | Panel UI at `/plugins/story-room/story` (tree, text/findings/style viewer, canon, brief, runs, chats) and agent-model settings |
| `host.ts` | Host entry invoking `node tools/story/room.ts <cmd>` on the repo host via `hostContract` |
| `contract.ts` / `types.ts` | Zod `hostContract` (`ROOM_COMMANDS`) and read-only story DTO types |
| `skills/story-room/SKILL.md` | Bundled BB skill documenting the panel and `worker` RPC chain |
| `package.json` | Scripts and the `bb` manifest (`server`, `app`, `host`, `skills`, icons) |

## Commands

```sh
npm run typecheck    # tsc --noEmit
npm test             # node --import tsx --test tests/*.test.ts
npm run build        # bb plugin build
test-bench .         # 3-OS clean-slate verification (Linux, macOS, Windows) of the pushed commit
```

Production installs on the live BB hub come **only from GitHub** (`bb plugin install git:https://github.com/VKirill/bb-plugin-story-room.git@<tag>`); never leave a local `path:` install there.

## Plugin-Specific Invariants & Gotchas

- **Zero story-format logic in plugin:** all story reads/runs/model writes delegate to the target repo's `tools/story/room.ts` via the `ROOM_COMMANDS` allowlist; fix data issues in the story repo, not via plugin workarounds.
- **Strict input & subprocess safety:** keep path-traversal (`..`) checks on `file` and `execFile("node", ...)` without shell interpolation in `host.ts` (25 s timeout, 8 MiB `maxBuffer`, abort signal wired).
- **Thread spawning & role models:** visible panel chats use role `showrunner`; hidden `worker` chain threads (`tools/story/chain.ts`) resolve `provider/model` from `story/_room/models.yaml` `threads` and run in `<repo>/story`.
- **Metadata pagination limit:** `bb.sdk.threads.experimental_listPluginMetadata` accepts at most 200 thread ids per call; keep chunked pagination in `chats`.

## Documentation

| Document | Path | Description |
| --- | --- | --- |
| README | [README.md](README.md) | Landing page and setup |
| Changelog | [CHANGELOG.md](CHANGELOG.md) | Release history |
| Story Room skill | [skills/story-room/SKILL.md](skills/story-room/SKILL.md) | Panel surface, data provenance, `worker` RPC chain |

## AI Context Files

| File | Purpose |
| --- | --- |
| AGENTS.md | This structural map for AI agents |
| [.ai-factory/DESCRIPTION.md](.ai-factory/DESCRIPTION.md) | Project specification and tech stack |
| [.ai-factory/ARCHITECTURE.md](.ai-factory/ARCHITECTURE.md) | Architecture: Structured Modules (Technical Layer), gradual migration |
| [.ai-factory/rules/base.md](.ai-factory/rules/base.md) | Detected coding conventions |
| [.ai-factory/config.yaml](.ai-factory/config.yaml) | AI Factory settings (UI `ru`, artifacts `en`, base branch `main`) |
| CLAUDE.md | Imports this file (`@AGENTS.md`) plus the GitNexus block |

## Agent Rules

- Run shell commands one logical step at a time; do not chain unrelated commands with `&&`.
  - Wrong: `git checkout main && git pull`
  - Right: first `git checkout main`, then `git pull origin main`
- Check `git status` before editing; parallel agents may share this repo. Preserve others' changes.
- New code follows `.ai-factory/ARCHITECTURE.md`; legacy root files migrate only when touched.
- Never put keys, tokens, or personal host paths in code or docs; use plugin settings and `bb env-catalog` secret names.
