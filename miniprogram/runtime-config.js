// 生产分支将此开关设为 true，开发工具预览该分支时也关闭外卖。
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

let catalogVersion = version
if (productionBuild && version === 'develop') {
  try {
    // 生产分支在模拟器中只读生产目录，真机开发版和体验版仍走原来的路由。
    const platform = wx.getDeviceInfo?.()?.platform ?? wx.getSystemInfoSync?.()?.platform
    if (platform === 'devtools') catalogVersion = 'release'
  } catch { /* 无法识别平台时保留微信版本对应的目录。 */ }
}

const apiRoot = Object.prototype.hasOwnProperty.call(routes, catalogVersion) ? routes[catalogVersion] : ''
module.exports = {
  productionBuild,
  demoDelivery: !productionBuild && (version === 'develop' || version === 'trial'),
  catalogUrl: apiRoot ? apiRoot + 'catalog/' : '',
  accountUrl: apiRoot ? apiRoot + 'auth/' : ''
}
