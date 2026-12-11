// 生产包在开发、体验和正式版均使用生产接口，并关闭模拟外卖。
const productionBuild = false

const routes = {
  develop: 'https://yokry.com/api/v1/',
  trial: 'https://yokry.com/api/v1/',
  release: 'https://yokry.com/prod/api/v1/'
}

let version
try {
  version = wx.getAccountInfoSync()?.miniProgram?.envVersion
} catch { /* 无法识别微信版本时沿用随包菜库，避免请求错误的环境。 */ }

const knownVersion = Object.prototype.hasOwnProperty.call(routes, version)
const apiRoot = knownVersion ? routes[productionBuild ? 'release' : version] : ''
module.exports = {
  productionBuild,
  demoDelivery: !productionBuild && (version === 'develop' || version === 'trial'),
  catalogUrl: apiRoot ? apiRoot + 'catalog/' : '',
  accountUrl: apiRoot ? apiRoot + 'auth/' : ''
}
