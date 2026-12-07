# AGENTS.md

Guidance for coding agents working on this repository. To use the skill rather than change it, read `SKILL.md`.

## What this is

An agent skill in the open `SKILL.md` format for designing and building native WeChat Mini Programs with stock controls. The repository root is the skill folder, and it doubles as a small npm package whose only job is installing the skill into agents.

## Layout

| Path | Role | Shipped to agents |
| --- | --- | --- |
| `SKILL.md` | Frontmatter (`name`, `description`) and the design rules. Loaded whenever the skill triggers. | yes |
| `references/implementation.md` | Setup, wiring, platform requirements, verification. Read on demand. | yes |
| `scripts/mock-wx.js` | `loadPage`, `checkRoutes`, `resetModules` for local checks without DevTools. | yes |
| `agents/openai.yaml` | Codex display metadata. | yes |
| `bin/install.js` | Installer behind `npx github:gilzero/wechat-miniprogram-native`. | no |
| `evals/evals.json`, `evals/fixture-shop/` | Evaluation prompts, expectations and a fixture project. | no |
| `tests/` | Tests for `scripts/mock-wx.js`. | no |

`SKILL_FILES` in `bin/install.js` and `files` in `package.json` decide what ships. Update both when adding a top-level folder the skill needs.

## Commands

- `bun test` runs the script tests. They use `node:test`, so `node --test tests/mock-wx.test.js` also works; keep both passing.
- `node bin/install.js --dry-run` shows where the skill would be installed. `--project <dir>` targets a scratch folder for testing; avoid installing into real agent folders while testing.
- There is no build step, no lint config and no database, so there are no migrations.

## Conventions

- `scripts/` and `bin/` are dependency-free CommonJS that must run under both bun and node 18+. Do not add packages.
- Non-test code files start with the two-line `@file` / `@desc` metaheader (after the shebang in `bin/install.js`).
- Existing code style: no semicolons, single quotes, two-space indent.
- The fixture project under `evals/fixture-shop/` is deliberately built with a custom tab bar, custom header, simulated tabs and Vant. Do not "fix" it; eval 2 depends on those flaws.

## Editing the skill text

- Keep `SKILL.md` lean; it is in context on every use. Put procedure and detail in `references/implementation.md` and point to the section by name.
- Explain why a rule exists rather than adding emphatic wording.
- The `description` field is what makes agents pick the skill. Change it deliberately and keep the exclusions (Taro, uni-app, `web-view`).
- Version and quota facts about WeChat (minimum base library, storage limits) carry the date they were checked. Recheck the official page before changing or adding one, and update the date.
- When behaviour of `scripts/mock-wx.js` changes, update its header comment, the usage notes in `references/implementation.md`, and the tests together.

## Agent skill folders

The installer writes to the folders each agent documents (checked 2026-12-07). Recheck the agent's docs before changing `AGENTS` in `bin/install.js`.

| Agent | User | Project |
| --- | --- | --- |
| Claude Code | `~/.claude/skills/` | `.claude/skills/` |
| OpenAI Codex | `~/.agents/skills/` | `.agents/skills/` |
| Gemini CLI | `~/.agents/skills/` | `.agents/skills/` |
| Google Antigravity | `~/.gemini/config/skills/` | `.agents/skills/` |

## Evaluating changes

`evals/evals.json` holds four prompts with expectations: a new settings app, the fixture migration, a Chinese design-only request, and a booking page with payment and reminders. Compare a changed skill against the previous commit on these before relying on it. Keep run outputs outside this repository, for example in a sibling `wechat-miniprogram-native-workspace/` folder.

## Versioning and release

- The version lives in `package.json`. Bump the patch level unless told otherwise.
- `package.json` is marked `private` so the package cannot be published to npm by accident; installation is from GitHub.
- The `npx github:` install only works for people who can read the repository.
