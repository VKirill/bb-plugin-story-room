# Changelog

## 0.1.2 — 2026-12-11
- Scope `story-room` agent skill via `bb.agents.configure` (`src/modules/scope/`) strictly to sessions inside the configured story repo (`repo` / `host` / `project`) and threads spawned by `story-room`, failing closed outside that workspace.
- Drop unused native `better-sqlite3` devDependency and add 3-OS CI workflow (`ubuntu-latest`, `macos-latest`, `windows-latest`) plus `node:test` coverage.

## 0.1.1 — 2026-10-23
- Skill renamed: `mea-culpa-story` → `meaculpa-story` (game skills now use the `meaculpa-*` / `roblox-*` / `game-*` prefixes). Chat prompts and the plugin skill point to the new name.

## 0.1.0
- Сценарная: BB panel over a story repo (tree, texts with header, history and checks, canon, runs, agent chats); agent threads with worker RPC for the editing chain.
