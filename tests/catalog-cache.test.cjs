const assert = require('node:assert/strict')
const { test } = require('node:test')

const endpoint = 'https://catalog.example.test/api/v1/catalog/'
const oldKey = 'easy-choose-catalog-v1'

function quotaStorage() {
  const values = new Map()
  return {
    getStorageSync: key => values.get(key),
    setStorageSync(key, value) {
      assert(Buffer.byteLength(JSON.stringify(value)) < 1000000, '单项缓存超过 1 MB')
      values.set(key, value)
    },
    removeStorageSync(key) { values.delete(key) }
  }
}

test('大目录缓存跨小程序重启恢复，失败写入保留前一个版本', () => {
  const { readCachedCatalog, writeCachedCatalog } = require('../miniprogram/catalog-cache')
  const wx = quotaStorage()
  const old = { version: 'one', description: '同一道食材'.repeat(100000) }
  writeCachedCatalog(wx, endpoint, old)
  assert.deepEqual(readCachedCatalog(wx, endpoint), old)
  assert.equal(readCachedCatalog(wx, 'https://other.example.test/'), undefined)

  const set = wx.setStorageSync
  let writes = 0
  wx.setStorageSync = (key, value) => {
    if (++writes === 2) throw new Error('设备存储空间不足')
    set(key, value)
  }
  assert.throws(() => writeCachedCatalog(wx, endpoint, { ...old, version: 'two' }), /存储空间不足/)
  assert.deepEqual(readCachedCatalog(wx, endpoint), old)
  wx.setStorageSync = set
  const newCatalog = { ...old, version: 'three' }
  writeCachedCatalog(wx, endpoint, newCatalog)
  assert.deepEqual(readCachedCatalog(wx, endpoint), newCatalog)
})

test('上线前的单项缓存仍可读取，并可替换为分块目录', () => {
  const { readCachedCatalog, writeCachedCatalog } = require('../miniprogram/catalog-cache')
  const wx = quotaStorage()
  wx.setStorageSync(oldKey, { url: endpoint, catalog: { version: 'legacy' } })
  assert.deepEqual(readCachedCatalog(wx, endpoint), { version: 'legacy' })
  writeCachedCatalog(wx, endpoint, { version: 'current' })
  assert.deepEqual(readCachedCatalog(wx, endpoint), { version: 'current' })
})
