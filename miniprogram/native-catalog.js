const { Model } = require('./core/model')
const { catalogHttpsOrigin, libraryPageUrl, parseLibraryPage, parseOnlineCatalog } = require('./core/online-catalog')
const { readCachedCatalog, writeCachedCatalog } = require('./catalog-cache')
const { catalogUrl, demoDelivery } = require('./runtime-config')
const { CHOICE_STORAGE_KEY, readStorage } = require('./choice-storage')
const { dishPhotoUrl } = require('./native-media')

function getChoiceModel() {
  const app = getApp()
  if (!app.choiceModel) {
    app.choiceModel = new Model(readStorage(wx, CHOICE_STORAGE_KEY), undefined, { demoDelivery, photoUrl: dishPhotoUrl })
    if (catalogHttpsOrigin(catalogUrl)) {
      const cache = parseOnlineCatalog(readCachedCatalog(wx, catalogUrl), catalogUrl)
      if (cache) app.choiceModel.setCatalog(cache, 'fallback')
    }
  }
  return app.choiceModel
}

function refreshCatalog() {
  const app = getApp()
  if (!catalogHttpsOrigin(catalogUrl) || Date.now() - (app.catalogRequestedAt || 0) < 30000) return
  app.catalogRequestedAt = Date.now()
  wx.request({
    url: catalogUrl,
    timeout: 5000,
    success({ statusCode, data, header }) {
      if (statusCode !== 200) return
      const catalog = parseOnlineCatalog(data, catalogUrl)
      if (!catalog) return
      // 能力以当前线上响应为准，目录内容和版本不变时也能接入已升级的后台。
      app.catalogSupportsPagination = Object.entries(header ?? {}).some(([name, value]) =>
        name.toLowerCase() === 'x-catalog-pagination' && value === '1')
      const model = getChoiceModel()
      if (!model.setCatalog(catalog)) return
      try { writeCachedCatalog(wx, catalogUrl, catalog) } catch { /* 本次会话仍可使用已校验的目录。 */ }
      const pages = getCurrentPages()
      pages[pages.length - 1]?.onCatalogUpdated?.(model)
    }
  })
}

function requestLibraryPage(batch, finish) {
  const app = getApp()
  const url = app.catalogSupportsPagination && catalogHttpsOrigin(catalogUrl) &&
    libraryPageUrl(catalogUrl, batch.version, batch.positions)
  if (!url) {
    finish()
    return
  }
  wx.request({
    url,
    timeout: 5000,
    success({ statusCode, data }) {
      if (statusCode === 404) app.catalogSupportsPagination = false
      finish(statusCode === 200 ? parseLibraryPage(data, catalogUrl, batch.version, batch.ids) : undefined)
      if (statusCode === 409) refreshCatalog()
    },
    fail: () => finish()
  })
}

module.exports = { getChoiceModel, refreshCatalog, requestLibraryPage }
