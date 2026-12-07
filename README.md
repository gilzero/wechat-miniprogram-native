# wechat-miniprogram-native

An agent skill for designing and building native WeChat Mini Programs (微信小程序) with the stock controls: WXML, WXSS, `app.json`, built-in components, system navigation and `wx` APIs, verified in WeChat DevTools.

It follows the open `SKILL.md` format, so the same folder works in Claude Code, OpenAI Codex, Gemini CLI and Google Antigravity.

## Install

One command installs it for every supported agent found on your machine:

```bash
npx --yes github:gilzero/wechat-miniprogram-native
```

To upgrade, run the same command again: it fetches the latest version, replaces the installed copy and prints the old and new version numbers. `--yes` skips npm's confirmation, so the command also works when a coding agent runs it for you. `bunx github:gilzero/wechat-miniprogram-native` works the same way.

To install a specific version, add its tag. Releases are tagged `v<version>`; see the [tags](https://github.com/gilzero/wechat-miniprogram-native/tags) for the list.

```bash
npx --yes github:gilzero/wechat-miniprogram-native#v1.0.2
```

Name agents to pick them, or install into a project instead of your user folder:

```bash
npx --yes github:gilzero/wechat-miniprogram-native claude codex
```

```bash
npx --yes github:gilzero/wechat-miniprogram-native --project
```

Start a new agent session afterwards.

| Option | Effect |
| --- | --- |
| `claude` `codex` `gemini` `antigravity` `all` | Agents to install for. Default: those found in your home folder. |
| `--project [dir]` | Install into a project (default: current directory). |
| `--link` | Symlink to a local checkout instead of copying, for developing the skill. |
| `--force` | Replace an existing symlink that points elsewhere. |
| `--uninstall` | Remove the skill from the selected agents. |
| `--dry-run` | Show what would change. |
| `--version` | Print the version the installer carries. |

### Where it goes

| Agent | User install | Project install |
| --- | --- | --- |
| Claude Code | `~/.claude/skills/` | `.claude/skills/` |
| OpenAI Codex | `~/.agents/skills/` | `.agents/skills/` |
| Gemini CLI | `~/.agents/skills/` | `.agents/skills/` |
| Google Antigravity | `~/.gemini/config/skills/` | `.agents/skills/` |

Only `SKILL.md`, `references/`, `scripts/` and `agents/` are copied, plus a `.version` file recording what was installed.

### Other ways to install

With the [`skills`](https://github.com/vercel-labs/skills) CLI, which copies the whole repository including `evals/` and `tests/`, and upgrades with `npx skills update`:

```bash
npx skills add gilzero/wechat-miniprogram-native -g -a claude-code -a codex -a gemini-cli -a antigravity
```

With Gemini CLI's own command:

```bash
gemini skills install https://github.com/gilzero/wechat-miniprogram-native.git
```

From a clone, linked so edits take effect immediately:

```bash
git clone https://github.com/gilzero/wechat-miniprogram-native.git && node wechat-miniprogram-native/bin/install.js --link
```

## Use

Ask the agent for a Mini Program design or build, for example "设计一个预约理发的微信小程序" or "add an order detail page with standard WeChat controls". The skill is not for Taro, uni-app or other cross-platform frameworks, nor for H5 pages in a `web-view`.

## Contents

| Path | Purpose |
| --- | --- |
| `SKILL.md` | Design rules and the stock control for each screen need. |
| `references/implementation.md` | Project setup, wiring, platform requirements and verification. |
| `scripts/mock-wx.js` | Runs page handlers with a stubbed `wx` and checks navigation targets. |
| `agents/openai.yaml` | Display metadata for Codex. |
| `bin/install.js` | The installer behind the `npx` command. |
| `evals/` | Test prompts and a fixture project for evaluating the skill. |
| `tests/` | Tests for `scripts/mock-wx.js`. |

## Develop

```bash
bun test
```

`AGENTS.md` describes the layout, conventions and how to evaluate a change. The current version is in `package.json`.
