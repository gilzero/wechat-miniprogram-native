# AGENTS.md

Guidance for coding agents working on this repository. To use the skill rather than change it, read `SKILL.md`.

## What this is

An agent skill in the open `SKILL.md` format for designing and building native WeChat Mini Programs with stock controls. The repository root is the skill folder, and it doubles as a small npm package whose only job is installing the skill into agents.

## Example prompts

Prompts that should trigger the skill. Naming it (`$wechat-miniprogram-native` in Codex, `/wechat-miniprogram-native` in Claude Code) forces it; otherwise the agent picks it from the description.

Design only:

- 帮我设计一个预约理发的微信小程序：门店列表、选择服务和时间预约、我的预约（可取消）。先只要设计，不用写代码。
- Design a Mini Program for a community library: search books, reserve one, see my loans. Give me the page map and each page's states before any code.
- 我们要做会员积分小程序，有积分明细、兑换礼品、个人资料三块。先出页面结构，并列出需要后端和公众平台后台配合的事项。

New project:

- Build a new WeChat Mini Program with one Settings page: a notifications switch, a daily reminder time, a nickname field with Save. Follow the phone's dark mode and save on the device.
- 新建一个原生微信小程序，两个 tab：待办列表和已完成。可以新增、勾选完成、删除，数据存在本地。我的 AppID 是 wx…

Feature in an existing project:

- 给我的瑜伽馆小程序做课程预约下单页：选课程和上课时间，填手机号，预约成功后发上课提醒，然后微信支付定金 50 元。后端我来写，先用假数据，并告诉我后端要配合做什么。
- Add an order detail page that opens when you tap an order in `pages/orders/index`, with a cancel button that asks for confirmation.
- 在门店详情页加上「导航到店」和「拨打电话」，用户拒绝定位授权时页面也要能正常用。

Converting to stock controls:

- In this shop Mini Program, replace the custom tab bar and custom header with the standard WeChat ones.
- 这个页面的筛选是自己用 view 模拟的 tab，换成微信原生控件，其他页面先别动。

Checking and verifying:

- This project won't open in DevTools because it has no AppID yet. Check what you can locally and tell me what is still unverified.
- 我们最低要支持基础库 2.20，帮我核对设置页用到的组件和 API 哪些不兼容。

Should not trigger it: Taro, uni-app or mpvue projects, and H5 pages shown in a `web-view`.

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
- Install or upgrade for a user with `npx --yes github:gilzero/wechat-miniprogram-native`; the same command does both and prints the versions.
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
- Tag each release commit `v<version>` (for example `git tag v1.0.2 && git push origin v1.0.2`). Users pin a version with `npx --yes github:gilzero/wechat-miniprogram-native#v1.0.2`.
- `package.json` is marked `private` so the package cannot be published to npm by accident; installation is from GitHub.
- The `npx github:` install only works for people who can read the repository.
