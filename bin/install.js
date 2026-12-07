#!/usr/bin/env node
// @file: install.js
// @desc: install skill into coding agents
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const SKILL_NAME = 'wechat-miniprogram-native'
const SKILL_ROOT = path.resolve(__dirname, '..')
const SKILL_FILES = ['SKILL.md', 'references', 'scripts', 'agents']
const SKILL_VERSION = require('../package.json').version
// Written into each copy so a later run can report what it replaced.
const VERSION_FILE = '.version'

// Documented skill folders, checked 2026-12-07. `home` detects the agent; `user` and `project` hold skills.
// Codex and Gemini CLI both read .agents/skills, so one copy there serves both.
const AGENTS = {
  claude: { label: 'Claude Code', home: '.claude', user: '.claude/skills', project: '.claude/skills' },
  codex: { label: 'OpenAI Codex', home: '.codex', user: '.agents/skills', project: '.agents/skills' },
  gemini: { label: 'Gemini CLI', home: '.gemini', user: '.agents/skills', project: '.agents/skills' },
  antigravity: {
    label: 'Google Antigravity',
    home: '.gemini/antigravity',
    user: '.gemini/config/skills',
    project: '.agents/skills'
  }
}

const USAGE = `Install the ${SKILL_NAME} skill into coding agents.

Usage: install [agent...] [options]
       Run it again at any time to upgrade to the latest version.

Agents: ${Object.keys(AGENTS).join(', ')}, all
        With none named, installs for every agent found on this machine.

Options:
  --project [dir]  install into a project (default: current directory) instead of your user folder
  --link           symlink to this checkout instead of copying (for developing the skill)
  --force          replace an existing symlink that points elsewhere
  --uninstall      remove the skill from the selected agents
  --dry-run        show what would change without changing anything
  --version        print the version this installer carries
  -h, --help       show this help`

class UsageError extends Error {}

function parseArguments(argv) {
  const options = { agents: [], projectDirectory: null, link: false, force: false, uninstall: false, dryRun: false, help: false, version: false }
  const flags = { '--link': 'link', '--force': 'force', '--uninstall': 'uninstall', '--dry-run': 'dryRun', '--help': 'help', '-h': 'help', '--version': 'version', '-v': 'version' }
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]
    if (argument === '--project') {
      const next = argv[index + 1]
      const hasDirectory = next !== undefined && !next.startsWith('-') && !(next in AGENTS) && next !== 'all'
      options.projectDirectory = path.resolve(hasDirectory ? next : '.')
      if (hasDirectory) index += 1
    } else if (argument in flags) {
      options[flags[argument]] = true
    } else if (argument === 'all') {
      options.agents = Object.keys(AGENTS)
    } else if (argument in AGENTS) {
      options.agents.push(argument)
    } else {
      throw new UsageError(`Unknown argument: ${argument}`)
    }
  }
  return options
}

function selectAgents(options) {
  if (options.agents.length > 0) return [...new Set(options.agents)]
  // In a project every agent is a candidate; for a user install, only those already set up.
  if (options.projectDirectory) return Object.keys(AGENTS)
  return Object.keys(AGENTS).filter((name) => fs.existsSync(path.join(os.homedir(), AGENTS[name].home)))
}

function existingEntry(target) {
  try {
    return fs.lstatSync(target)
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

// Null for a dangling symlink, which has no real path.
function realPathOrNull(target) {
  try {
    return fs.realpathSync(target)
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

function installedVersion(target) {
  try {
    return fs.readFileSync(path.join(target, VERSION_FILE), 'utf8').trim()
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null
    throw error
  }
}

function installInto(target, options) {
  const entry = existingEntry(target)
  const previousVersion = entry ? installedVersion(target) : null
  const destination = entry ? realPathOrNull(target) : null
  const pointsHere = destination === fs.realpathSync(SKILL_ROOT)
  if (entry?.isSymbolicLink() && destination !== null) {
    if (pointsHere) return 'already linked to this checkout'
    if (!options.force) return `skipped: existing symlink to ${destination} (use --force to replace)`
  }
  // Reached through a symlinked skills folder; replacing it would delete our own source.
  if (pointsHere) return 'already this checkout'
  if (options.dryRun) {
    if (options.link) return 'would link'
    return entry ? `would replace ${previousVersion ?? 'existing copy'} with ${SKILL_VERSION}` : `would install ${SKILL_VERSION}`
  }

  if (entry?.isSymbolicLink()) fs.unlinkSync(target)
  else if (entry) fs.rmSync(target, { recursive: true, force: true })
  fs.mkdirSync(path.dirname(target), { recursive: true })
  if (options.link) {
    fs.symlinkSync(SKILL_ROOT, target, 'dir')
    return 'linked'
  }
  for (const name of SKILL_FILES) {
    fs.cpSync(path.join(SKILL_ROOT, name), path.join(target, name), { recursive: true })
  }
  fs.writeFileSync(path.join(target, VERSION_FILE), `${SKILL_VERSION}\n`)
  if (!entry) return `installed ${SKILL_VERSION}`
  if (previousVersion === SKILL_VERSION) return `reinstalled ${SKILL_VERSION}`
  return `updated ${previousVersion ?? 'existing copy'} to ${SKILL_VERSION}`
}

function uninstallFrom(target, options) {
  const entry = existingEntry(target)
  if (!entry) return 'not installed'
  if (options.dryRun) return 'would remove'
  if (entry.isSymbolicLink()) fs.unlinkSync(target)
  else fs.rmSync(target, { recursive: true, force: true })
  return 'removed'
}

function main() {
  const options = parseArguments(process.argv.slice(2))
  if (options.help) {
    console.log(USAGE)
    return
  }
  if (options.version) {
    console.log(SKILL_VERSION)
    return
  }
  const agentNames = selectAgents(options)
  if (agentNames.length === 0) {
    throw new UsageError('No supported agent found in your home folder. Name one, for example: install claude')
  }
  const scope = options.projectDirectory ? 'project' : 'user'
  const base = options.projectDirectory ?? os.homedir()
  const labelsByTarget = new Map()
  for (const name of agentNames) {
    const target = path.join(base, AGENTS[name][scope], SKILL_NAME)
    labelsByTarget.set(target, [...(labelsByTarget.get(target) ?? []), AGENTS[name].label])
  }
  for (const [target, labels] of labelsByTarget) {
    const outcome = options.uninstall ? uninstallFrom(target, options) : installInto(target, options)
    console.log(`${labels.join(' + ')}: ${outcome} (${target})`)
  }
  if (!options.uninstall && !options.dryRun) console.log('Restart the agent or start a new session to load the skill.')
}

try {
  main()
} catch (error) {
  if (!(error instanceof UsageError)) throw error
  console.error(`${error.message}\n\n${USAGE}`)
  process.exitCode = 2
}
