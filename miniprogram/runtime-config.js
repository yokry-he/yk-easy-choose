const routes = {
  develop: 'https://yokry.com/api/v1/catalog/',
  trial: 'https://yokry.com/api/v1/catalog/',
  release: 'https://yokry.com/prod/api/v1/catalog/'
}

let version
try {
  version = wx.getAccountInfoSync()?.miniProgram?.envVersion
} catch { /* 无法识别微信版本时沿用随包菜库，避免请求错误的环境。 */ }

module.exports = {
  catalogUrl: Object.prototype.hasOwnProperty.call(routes, version) ? routes[version] : ''
}
