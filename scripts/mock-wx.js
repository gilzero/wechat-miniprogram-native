// @file: mock-wx.js
// @desc: load page handlers with stubbed wx
//
// Usage (bun or node, CommonJS files built with Page(), Component() or App()):
//   const { loadPage, checkRoutes } = require('<skill>/scripts/mock-wx.js')
//   const { page, calls, storage } = loadPage('pages/orders/detail.js', { stack: 1 })
//   page.onLoad({ id: '101' })
//   const { page: app } = loadPage('app.js')  // then pass { app } when loading pages
//   checkRoutes('miniprogram')  // [] or a list of unregistered or misused route targets
//
// As on a device, wx.request, uploadFile, downloadFile, connectSocket, login,
// requestVirtualPayment, requirePrivacyAuthorize and getPrivacySetting never return a
// promise (await gives no response; wrap them in a Promise), and wx.navigateBack fails
// when the page stack holds one page.
//
// Several pages can be loaded together: each keeps its own wx, calls and storage, and they
// share required modules as in a real app. Call resetModules() (or pass fresh: true) to
// start the next scenario with those modules reloaded.
//
// Options:
//   storage    initial storage entries, e.g. { settings: { theme: 'dark' } }
//   fail       wx method names whose calls invoke `fail` instead of `success`
//   results    success payloads by method name, e.g. { showModal: { confirm: true } }
//   wx         replacement implementations by method name
//   stack      getCurrentPages().length (1 = opened directly from a share or scan)
//   app        object returned by getApp(); pass one object to several pages to share it
//   fresh      reload modules required by earlier page loads
//   sdkVersion SDKVersion reported by getAppBaseInfo and getSystemInfoSync
const fs = require('node:fs')
const path = require('node:path')

// Modules pulled in by page loads, so resetModules can evict their state.
const pageModules = new Set()

function resetModules() {
  for (const modulePath of pageModules) delete require.cache[modulePath]
  pageModules.clear()
}

// Synchronous despite having no Sync suffix; each returns an object.
const SYNC_OBJECT_APIS = ['getWindowInfo', 'getDeviceInfo', 'getSystemSetting', 'getAppAuthorizeSetting', 'getMenuButtonBoundingClientRect']

// Documented as not supporting promise style; the task APIs return a task object instead.
const TASK_APIS = new Set(['request', 'uploadFile', 'downloadFile', 'connectSocket'])
const CALLBACK_ONLY_APIS = new Set([...TASK_APIS, 'login', 'requestVirtualPayment', 'requirePrivacyAuthorize', 'getPrivacySetting'])

function createTask() {
  const ignore = () => {}
  return { abort: ignore, onHeadersReceived: ignore, offHeadersReceived: ignore, onProgressUpdate: ignore, offProgressUpdate: ignore }
}

class MockFailure {
  constructor(reason) {
    this.reason = reason
  }
}

function setPath(target, keyPath, value) {
  const keys = []
  for (const [, index, name] of keyPath.matchAll(/\[(\d+)\]|([^.[\]]+)/g)) {
    keys.push(index === undefined ? name : Number(index))
  }
  const last = keys.pop()
  let node = target
  keys.forEach((key, position) => {
    if (node[key] === undefined || node[key] === null) {
      const nextKey = keys[position + 1] ?? last
      node[key] = typeof nextKey === 'number' ? [] : {}
    }
    node = node[key]
  })
  node[last] = value
}

function loadPage(pageFile, options = {}) {
  const calls = []
  const storage = new Map(Object.entries(options.storage ?? {}))
  const failing = new Set(options.fail ?? [])
  const results = options.results ?? {}
  const sdkVersion = options.sdkVersion ?? '3.0.0'
  let app = options.app ?? { globalData: {} }

  // Like wx, async-style methods return a promise only when called without callbacks,
  // and callback-only methods never do.
  const asyncCall = (name, action) => (arg = {}) => {
    calls.push({ name, arg })
    const callbackOnlyReturn = TASK_APIS.has(name) ? createTask() : undefined
    const usesCallbacks = CALLBACK_ONLY_APIS.has(name) || Boolean(arg.success || arg.fail || arg.complete)
    const outcome = failing.has(name) ? new MockFailure('mocked') : action?.(arg)
    if (outcome instanceof MockFailure) {
      const error = { errMsg: `${name}:fail ${outcome.reason}` }
      arg.fail?.(error)
      arg.complete?.(error)
      return usesCallbacks ? callbackOnlyReturn : Promise.reject(error)
    }
    const result = { errMsg: `${name}:ok`, ...(outcome ?? {}), ...(results[name] ?? {}) }
    arg.success?.(result)
    arg.complete?.(result)
    return usesCallbacks ? callbackOnlyReturn : Promise.resolve(result)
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
    getStorage: asyncCall('getStorage', ({ key }) =>
      storage.has(key) ? { data: storage.get(key) } : new MockFailure('data not found')
    ),
    setStorage: asyncCall('setStorage', ({ key, data }) => void storage.set(key, data)),
    removeStorage: asyncCall('removeStorage', ({ key }) => void storage.delete(key)),
    navigateBack: asyncCall('navigateBack', () =>
      (options.stack ?? 1) <= 1 ? new MockFailure('cannot navigate back at first page') : undefined
    ),
    ...Object.fromEntries(SYNC_OBJECT_APIS.map((name) => [name, syncCall(name, () => ({ ...results[name] }))])),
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
  let isApp = false
  // Page code reads these globals when it runs, so each handler call reinstalls its own page's.
  const activate = () => {
    globalThis.wx = wx
    globalThis.getApp = () => app
    globalThis.getCurrentPages = () => Array.from({ length: options.stack ?? 1 }, () => ({}))
  }
  activate()
  globalThis.Page = (pageDefinition) => {
    definition = pageDefinition
  }
  globalThis.Component = (componentDefinition) => {
    definition = componentDefinition
    isComponent = true
  }
  globalThis.App = (appDefinition) => {
    definition = appDefinition
    isApp = true
  }

  if (options.fresh) resetModules()
  const resolved = path.resolve(pageFile)
  // The cache is keyed by real path, which differs when the project sits behind a symlink.
  delete require.cache[require.resolve(resolved)]
  const loadedBefore = new Set(Object.keys(require.cache))
  require(resolved)
  for (const modulePath of Object.keys(require.cache)) {
    if (!loadedBefore.has(modulePath)) pageModules.add(modulePath)
  }
  if (!definition) throw new Error(`${pageFile} did not call Page(), Component() or App()`)

  const page = {}
  const bindHandlers = (source) =>
    Object.fromEntries(
      Object.entries(source).map(([name, member]) => [
        name,
        typeof member === 'function'
          ? (...args) => {
              activate()
              return member.apply(page, args)
            }
          : member
      ])
    )
  if (isApp) {
    // An app has no view data, and its own handlers see it through getApp().
    app = Object.assign(page, bindHandlers(definition))
    return { page, wx, calls, storage, app }
  }
  if (isComponent) {
    // Component pages keep handlers in `methods` and property defaults in `properties`.
    const propertyDefaults = Object.fromEntries(
      Object.entries(definition.properties ?? {}).map(([name, spec]) => [
        name,
        typeof spec === 'object' && spec !== null && 'value' in spec ? spec.value : undefined
      ])
    )
    Object.assign(page, bindHandlers(definition.methods ?? {}), {
      lifetimes: bindHandlers(definition.lifetimes ?? {})
    })
    page.data = { ...propertyDefaults, ...structuredClone(definition.data ?? {}) }
  } else {
    Object.assign(page, bindHandlers(definition))
    page.data = structuredClone(definition.data ?? {})
  }
  page.setData = (patch, callback) => {
    for (const [keyPath, value] of Object.entries(patch)) setPath(page.data, keyPath, value)
    callback?.()
  }
  return { page, wx, calls, storage, app }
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
      const attribute = (name) => tag.match(new RegExp(`(?<![\\w-])${name}=(["'])(.*?)\\1`))?.[2]
      const url = attribute('url')
      if (!url) continue
      const openType = attribute('open-type') ?? 'navigate'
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

module.exports = { loadPage, checkRoutes, resetModules }
