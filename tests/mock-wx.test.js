const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { test, beforeEach } = require('node:test')
const { loadPage, checkRoutes, resetModules } = require('../scripts/mock-wx.js')

const PAGE_SOURCE = `
const records = require('../../records.js')
Page({
  data: { count: 0 },
  add() {
    records.items.push('row')
    getApp().globalData.lastAdded = 'row'
    wx.showToast({ title: 'Added' })
    this.setData({ count: records.items.length, 'rows[0].name': 'first', 'filter.status': 'open' })
  },
  readGlobal() {
    this.setData({ lastAdded: getApp().globalData.lastAdded })
  },
  async restore() {
    try {
      const { data } = await wx.getStorage({ key: 'settings' })
      this.setData({ settings: data })
    } catch (error) {
      this.setData({ restoreError: error.errMsg })
    }
  }
})
`

let root

function writeFile(relativePath, content) {
  const fullPath = path.join(root, relativePath)
  fs.mkdirSync(path.dirname(fullPath), { recursive: true })
  fs.writeFileSync(fullPath, content)
}

const pagePath = (name) => path.join(root, 'pages', name, 'index.js')

beforeEach(() => {
  resetModules()
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'mock-wx-'))
  writeFile('records.js', 'module.exports = { items: [] }\n')
  writeFile('pages/list/index.js', PAGE_SOURCE)
  writeFile('pages/detail/index.js', PAGE_SOURCE)
})

test('each loaded page records its own wx calls', () => {
  const list = loadPage(pagePath('list'))
  const detail = loadPage(pagePath('detail'))
  list.page.add()
  assert.deepEqual(list.calls.map((call) => call.name), ['showToast'])
  assert.deepEqual(detail.calls, [])
})

test('getApp returns the same object across calls', () => {
  const { page, app } = loadPage(pagePath('list'))
  page.add()
  page.readGlobal()
  assert.equal(page.data.lastAdded, 'row')
  assert.equal(app.globalData.lastAdded, 'row')
})

test('pages given one app object share it', () => {
  const app = { globalData: {} }
  const list = loadPage(pagePath('list'), { app })
  const detail = loadPage(pagePath('detail'), { app })
  list.page.add()
  detail.page.readGlobal()
  assert.equal(detail.page.data.lastAdded, 'row')
})

test('pages loaded together share required modules', () => {
  const list = loadPage(pagePath('list'))
  const detail = loadPage(pagePath('detail'))
  list.page.add()
  detail.page.add()
  assert.equal(detail.page.data.count, 2)
})

test('fresh and resetModules reload required modules', () => {
  loadPage(pagePath('list')).page.add()
  const reloaded = loadPage(pagePath('list'), { fresh: true })
  reloaded.page.add()
  assert.equal(reloaded.page.data.count, 1)

  resetModules()
  const afterReset = loadPage(pagePath('list'))
  afterReset.page.add()
  assert.equal(afterReset.page.data.count, 1)
})

test('setData creates arrays for index paths and objects for names', () => {
  const { page } = loadPage(pagePath('list'))
  page.add()
  assert.deepEqual(page.data.rows, [{ name: 'first' }])
  assert.deepEqual(page.data.filter, { status: 'open' })
})

test('getStorage fails for a missing key and succeeds for a stored one', async () => {
  const empty = loadPage(pagePath('list'))
  await empty.page.restore()
  assert.equal(empty.page.data.restoreError, 'getStorage:fail data not found')

  const stored = loadPage(pagePath('list'), { storage: { settings: { theme: 'dark' } } })
  await stored.page.restore()
  assert.deepEqual(stored.page.data.settings, { theme: 'dark' })
})

test('named calls fail when listed in fail', async () => {
  const { page } = loadPage(pagePath('list'), { storage: { settings: {} }, fail: ['getStorage'] })
  await page.restore()
  assert.equal(page.data.restoreError, 'getStorage:fail mocked')
})

test('checkRoutes reads the url attribute in either quote style', () => {
  writeFile(
    'app.json',
    JSON.stringify({
      pages: ['pages/list/index', 'pages/detail/index'],
      tabBar: { list: [{ pagePath: 'pages/list/index' }] }
    })
  )
  writeFile(
    'pages/list/index.wxml',
    [
      '<navigator data-url="/pages/ignored/index" url="/pages/detail/index?id={{item.id}}">ok</navigator>',
      "<navigator url='/pages/missing/index'>missing</navigator>",
      "<navigator url='/pages/detail/index' open-type='switchTab'>not a tab</navigator>",
      '<navigator url="/pages/list/index">tab by navigate</navigator>'
    ].join('\n')
  )
  assert.deepEqual(checkRoutes(root), [
    'pages/list/index.wxml: navigateTo to unregistered page pages/missing/index',
    'pages/list/index.wxml: switchTab to non-tab page pages/detail/index',
    'pages/list/index.wxml: navigateTo to tab page pages/list/index; use switchTab'
  ])
})
