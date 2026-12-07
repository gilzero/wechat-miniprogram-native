// @file: mock-wx.js
// @desc: load page handlers with stubbed wx
//
// Usage (bun or node, CommonJS page files built with Page() or Component()):
//   const { loadPage, checkRoutes } = require('<skill>/scripts/mock-wx.js')
//   const { page, calls, storage } = loadPage('pages/orders/detail.js', { stack: 1 })
//   page.onLoad({ id: '101' })
//   checkRoutes('miniprogram')  // [] or a list of unregistered or misused route targets
//
// Options:
//   storage    initial storage entries, e.g. { settings: { theme: 'dark' } }
//   fail       wx method names whose calls invoke `fail` instead of `success`
//   results    success payloads by method name, e.g. { showModal: { confirm: true } }
//   wx         replacement implementations by method name
//   stack      getCurrentPages().length (1 = opened directly from a share or scan)
//   sdkVersion SDKVersion reported by getAppBaseInfo and getSystemInfoSync
const fs = require('node:fs')
const path = require('node:path')

function setPath(target, keyPath, value) {
  const keys = keyPath.replace(/\[(\d+)\]/g, '.$1').split('.')
  const last = keys.pop()
  let node = target
  for (const key of keys) {
    if (node[key] === undefined || node[key] === null) node[key] = {}
    node = node[key]
  }
  node[last] = value
}

function loadPage(pageFile, options = {}) {
  const calls = []
  const storage = new Map(Object.entries(options.storage ?? {}))
  const failing = new Set(options.fail ?? [])
  const results = options.results ?? {}
  const sdkVersion = options.sdkVersion ?? '3.0.0'

  // Like wx, async-style methods return a promise only when called without callbacks.
  const asyncCall = (name, action) => (arg = {}) => {
    calls.push({ name, arg })
    const usesCallbacks = Boolean(arg.success || arg.fail || arg.complete)
    if (failing.has(name)) {
      const error = { errMsg: `${name}:fail mocked` }
      arg.fail?.(error)
      arg.complete?.(error)
      return usesCallbacks ? undefined : Promise.reject(error)
    }
    const result = { errMsg: `${name}:ok`, ...(action?.(arg) ?? {}), ...(results[name] ?? {}) }
    arg.success?.(result)
    arg.complete?.(result)
    return usesCallbacks ? undefined : Promise.resolve(result)
  }
  const syncCall = (name, action) => (...args) => {
    calls.push({ name, args })
    if (failing.has(name)) throw new Error(`${name}:fail mocked`)
    return action?.(...args)
  }

  const base = {
    getStorageSync: syncCall('getStorageSync', (key) => storage.get(key) ?? ''),
    setStorageSync: syncCall('setStorageSync', (key, data) => void storage.set(key, data)),
    removeStorageSync: syncCall('removeStorageSync', (key) => void storage.delete(key)),
    getStorage: asyncCall('getStorage', ({ key }) => ({ data: storage.get(key) })),
    setStorage: asyncCall('setStorage', ({ key, data }) => void storage.set(key, data)),
    removeStorage: asyncCall('removeStorage', ({ key }) => void storage.delete(key)),
    getAppBaseInfo: syncCall('getAppBaseInfo', () => ({ SDKVersion: sdkVersion })),
    getSystemInfoSync: syncCall('getSystemInfoSync', () => ({ SDKVersion: sdkVersion })),
    canIUse: syncCall('canIUse', () => true),
    ...options.wx
  }
  const wx = new Proxy(base, {
    get(target, name) {
      if (typeof name !== 'string') return undefined
      if (!(name in target)) {
        target[name] = name.endsWith('Sync') ? syncCall(name) : asyncCall(name)
      }
      return target[name]
    }
  })

  let definition
  let isComponent = false
  globalThis.wx = wx
  globalThis.Page = (pageDefinition) => {
    definition = pageDefinition
  }
  globalThis.Component = (componentDefinition) => {
    definition = componentDefinition
    isComponent = true
  }
  globalThis.getApp = () => ({ globalData: {} })
  globalThis.getCurrentPages = () => Array.from({ length: options.stack ?? 1 }, () => ({}))

  const resolved = path.resolve(pageFile)
  delete require.cache[resolved]
  require(resolved)
  if (!definition) throw new Error(`${pageFile} did not call Page() or Component()`)

  let page
  if (isComponent) {
    // Component pages keep handlers in `methods` and property defaults in `properties`.
    const propertyDefaults = Object.fromEntries(
      Object.entries(definition.properties ?? {}).map(([name, spec]) => [
        name,
        typeof spec === 'object' && spec !== null && 'value' in spec ? spec.value : undefined
      ])
    )
    page = { ...definition.methods, lifetimes: definition.lifetimes ?? {} }
    page.data = { ...propertyDefaults, ...structuredClone(definition.data ?? {}) }
  } else {
    page = Object.create(definition)
    page.data = structuredClone(definition.data ?? {})
  }
  page.setData = (patch, callback) => {
    for (const [keyPath, value] of Object.entries(patch)) setPath(page.data, keyPath, value)
    callback?.()
  }
  return { page, wx, calls, storage }
}

function listFiles(directory, extension) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === 'node_modules' || entry.name === 'miniprogram_npm') return []
    const fullPath = path.join(directory, entry.name)
    if (entry.isDirectory()) return listFiles(fullPath, extension)
    return entry.name.endsWith(extension) ? [fullPath] : []
  })
}

// Static check that literal navigation targets are registered pages, and switchTab targets are tabs.
function checkRoutes(miniprogramRoot) {
  const app = JSON.parse(fs.readFileSync(path.join(miniprogramRoot, 'app.json'), 'utf8'))
  const pages = new Set(app.pages ?? [])
  for (const subpackage of app.subpackages ?? app.subPackages ?? []) {
    for (const subpage of subpackage.pages ?? []) pages.add(`${subpackage.root.replace(/\/$/, '')}/${subpage}`)
  }
  const tabs = new Set((app.tabBar?.list ?? []).map((item) => item.pagePath))
  const problems = []

  const checkTarget = (file, sourceDirectory, method, url) => {
    const target = url.split(/[?{$]/)[0]
    if (!target || target.endsWith('/')) return
    const route = target.startsWith('/')
      ? target.slice(1)
      : path.posix.normalize(path.posix.join(sourceDirectory, target))
    const where = path.relative(miniprogramRoot, file)
    if (!pages.has(route)) problems.push(`${where}: ${method} to unregistered page ${route}`)
    else if (method === 'switchTab' && !tabs.has(route)) problems.push(`${where}: switchTab to non-tab page ${route}`)
    else if ((method === 'navigateTo' || method === 'redirectTo') && tabs.has(route)) problems.push(`${where}: ${method} to tab page ${route}; use switchTab`)
    else if (method === 'switchTab' && url.includes('?')) problems.push(`${where}: switchTab url carries a query string`)
  }

  for (const file of listFiles(miniprogramRoot, '.wxml')) {
    const sourceDirectory = path.posix.dirname(path.relative(miniprogramRoot, file).split(path.sep).join('/'))
    for (const [tag] of fs.readFileSync(file, 'utf8').matchAll(/<navigator\b[^>]*>/g)) {
      const url = tag.match(/\burl="([^"]*)"/)?.[1]
      if (!url) continue
      const openType = tag.match(/\bopen-type="([^"]*)"/)?.[1] ?? 'navigate'
      const method = { navigate: 'navigateTo', redirect: 'redirectTo', switchTab: 'switchTab', reLaunch: 'reLaunch' }[openType]
      if (method) checkTarget(file, sourceDirectory, method, url)
    }
  }
  for (const file of [...listFiles(miniprogramRoot, '.js'), ...listFiles(miniprogramRoot, '.ts')]) {
    const sourceDirectory = path.posix.dirname(path.relative(miniprogramRoot, file).split(path.sep).join('/'))
    const source = fs.readFileSync(file, 'utf8')
    const calls = source.matchAll(/wx\.(navigateTo|redirectTo|switchTab|reLaunch)\(\s*\{[^}]*?\burl\s*:\s*['"`]([^'"`]+)/g)
    for (const [, method, url] of calls) checkTarget(file, sourceDirectory, method, url)
  }
  return problems
}

module.exports = { loadPage, checkRoutes }
