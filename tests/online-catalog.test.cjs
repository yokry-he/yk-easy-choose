const assert = require('node:assert/strict')
const { mkdtempSync, readFileSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const { execFileSync } = require('node:child_process')
const { test, after } = require('node:test')
const { runInNewContext } = require('node:vm')

const compiled = mkdtempSync(join(tmpdir(), 'easy-choose-online-test-'))
after(() => rmSync(compiled, { recursive: true, force: true }))
execFileSync('tsc', [
  resolve(__dirname, '../miniprogram/core/model.ts'),
  '--module', 'commonjs', '--target', 'es2019', '--strict', '--outDir', compiled
], { stdio: 'inherit' })
const { Model } = require(join(compiled, 'model.js'))
const { foods } = require(join(compiled, 'catalog.js'))
const { recipes } = require(join(compiled, 'recipes.js'))
const { defaultUiConfig } = require(join(compiled, 'ui-copy.js'))

const endpoint = 'https://catalog.example.test/api/v1/catalog/'
const onlineId = 'online-dish'
const sampleFood = foods.find(food => food.id === '番茄炒蛋')
const sampleRecipe = recipes.find(recipe => recipe.id === sampleFood.id)
const parse = input => require(join(compiled, 'online-catalog.js')).parseOnlineCatalog(input, endpoint)
const { libraryPageUrl, parseLibraryPage } = require(join(compiled, 'online-catalog.js'))

function catalog(version = '1') {
  const image = 'https://catalog.example.test/media/tomato.jpg'
  return structuredClone({
    schemaVersion: 1, version,
    foods: [{ ...sampleFood, id: onlineId, name: '线上番茄炒蛋', image }],
    recipes: [{ ...sampleRecipe, id: onlineId, image }],
    uiConfig: { text: { homeTitle: '本周新菜单' }, tastes: {}, types: {} }
  })
}

test('生产构建的开发、体验和正式版均连接生产，普通构建继续区分微信版本', () => {
  const source = readFileSync(resolve(__dirname, '../miniprogram/runtime-config.js'), 'utf8')
  for (const productionBuild of [false, true]) {
    for (const [envVersion, expectedUrl, preview] of [
      ['develop', 'https://yokry.com/api/v1/catalog/', true],
      ['trial', 'https://yokry.com/api/v1/catalog/', true],
      ['release', 'https://yokry.com/prod/api/v1/catalog/', false],
      [undefined, '', false]
    ]) {
      for (const platform of ['ios', 'android', 'devtools']) {
        const module = { exports: {} }
        const wx = {
          getAccountInfoSync: () => ({ miniProgram: { envVersion } }),
          getDeviceInfo: () => ({ platform })
        }
        const script = source.replace(/const productionBuild = (false|true)/, 'const productionBuild = ' + productionBuild)
        runInNewContext(script, { module, wx })
        const expectedCatalog = productionBuild && envVersion ? 'https://yokry.com/prod/api/v1/catalog/' : expectedUrl
        const environment = `${productionBuild ? '生产' : '普通'}构建 · ${envVersion} · ${platform}`
        assert.equal(module.exports.catalogUrl, expectedCatalog, environment)
        assert.equal(module.exports.accountUrl, expectedCatalog.replace(/catalog\/$/, 'auth/'), environment)
        assert.equal(module.exports.demoDelivery, !productionBuild && preview)
      }
    }
  }
})

test('发布快照沿用种子字段，接受随包图片和同源 HTTPS 图片', () => {
  assert.equal(parse(catalog()).foods[0].image, catalog().foods[0].image)
  assert.equal(parse({ schemaVersion: 1, version: 'seed', foods, recipes, uiConfig: defaultUiConfig }).foods.length, foods.length)
  const foodOnly = catalog()
  foodOnly.recipes = []
  assert.deepEqual(parse(foodOnly).recipes, [])
  foodOnly.uiConfig = {}
  assert.deepEqual(parse(foodOnly).uiConfig, {})
})

test('原始三道菜仅在目录仍引用旧配图时改用新的随包封面', () => {
  const data = catalog()
  const replaced = [
    ['酸辣粉', 'suanlafen.jpg', 'suanlafen-cover.jpg'],
    ['麻婆豆腐', 'mapo-tofu.jpg', 'mapo-tofu-cover.jpg'],
    ['回锅肉', 'twice-cooked-pork.jpg', 'twice-cooked-pork-cover.jpg']
  ]
  for (const prefix of ['/assets/', 'https://catalog.example.test/static/assets/',
    'https://catalog.example.test/prod/static/assets/']) {
    for (const [id, oldFile, newFile] of replaced) {
      const image = prefix + oldFile
      const food = { ...sampleFood, id, image }
      const recipe = { ...sampleRecipe, id, image, photoCredit: '旧图', photoSource: 'https://example.test/old', photoLicense: '旧许可' }
      const parsed = parse({ ...data, foods: [food], recipes: [recipe] })
      assert.equal(parsed.foods[0].image, '/assets/' + newFile)
      assert.equal(parsed.recipes[0].image, parsed.foods[0].image)
      assert.match(parsed.recipes[0].photoCredit, /AI 生成/)
      assert.equal(parsed.recipes[0].photoSource, '')
      assert.equal(parsed.recipes[0].photoLicense, '')
      const page = parseLibraryPage({ schemaVersion: 1, version: data.version, foods: [food] }, endpoint, data.version, [id])
      assert.equal(page[0].image, parsed.foods[0].image)
      const custom = 'https://catalog.example.test/media/dish/' + oldFile
      const updated = parse({ ...data, foods: [{ ...food, image: custom }], recipes: [{ ...recipe, image: custom }] })
      assert.equal(updated.foods[0].image, custom)
      assert.equal(updated.recipes[0].photoCredit, '旧图')
    }
  }
})

test('旧目录中的默认品牌和版本升级到当前文案，自定义文案仍然生效', () => {
  const model = new Model(undefined, { text: { brand: '点兵点将', sheetAbout: '关于点兵点将', version: '0.1.0' } })
  assert.equal(model.copy.brand, '点饼点酱')
  assert.equal(model.copy.sheetAbout, '关于点饼点酱')
  assert.equal(model.copy.version, '1.0.0')

  const data = catalog()
  Object.assign(data.uiConfig.text, { brand: '河为灰-点冰点酱', sheetAbout: '关于点冰点酱', version: '1.0.1' })
  model.setCatalog(parse(data))
  assert.equal(model.copy.brand, '点饼点酱')
  assert.equal(model.copy.sheetAbout, '关于点饼点酱')
  assert.equal(model.copy.version, '1.0.0')
  assert.equal(model.copy.homeTitle, '本周新菜单')

  model.setUiConfig({ text: { brand: '家常菜单', sheetAbout: '关于家常菜单' } })
  assert.equal(model.copy.brand, '家常菜单')
  assert.equal(model.copy.sheetAbout, '关于家常菜单')
})

test('空菜库、未知版本、残缺配方、重复或孤立 ID 与非同源配图均拒绝整份更新', () => {
  for (const change of [
    data => { data.schemaVersion = 2 },
    data => { data.version = '' },
    data => { data.foods = [] },
    data => { data.foods.push(data.foods[0]) },
    data => { delete data.foods[0].restricted },
    data => { data.foods[0].image = '/assets/../other.jpg' },
    data => { data.foods[0].image = 'https://catalog.example.test@elsewhere.test/a.jpg' },
    data => { data.foods[0].image = 'http://catalog.example.test/a.jpg' },
    data => { data.recipes[0].image = 'https://elsewhere.test/a.jpg' },
    data => { data.recipes[0].id = 'missing' },
    data => { data.recipes[0].servings = 0 },
    data => { data.recipes[0].steps[0].instructions = '加入{missing}' },
    data => { data.recipes[0].ingredients.push(data.recipes[0].ingredients[0]) },
    data => { data.recipes[0].shops.douyin = null },
    data => { data.uiConfig.tastes = null }
  ]) {
    const invalid = catalog()
    change(invalid)
    assert.equal(parse(invalid), undefined)
  }
  assert.equal(parse('{坏掉的 JSON'), undefined)
})

test('线上新菜从同一目录进入推荐和菜库，仍应用全局忌口', () => {
  const model = new Model()
  assert.equal(typeof model.setCatalog, 'function')
  const data = catalog()
  data.foods[0].subtypes = ['蒸菜']
  model.setCatalog(parse(data))
  assert.equal(model.copy.homeTitle, '本周新菜单')
  assert.deepEqual(model.view().library.map(dish => dish.id), [onlineId])
  const { matchesFoodTypes } = require(join(compiled, 'catalog.js'))
  assert(matchesFoodTypes(parse(data).foods[0], ['蒸菜']))
  assert(!matchesFoodTypes(parse(data).foods[0], ['甜品']))
  model.action('confirmRecommend')
  assert.equal(model.view().recommendCurrent.id, onlineId)
  model.action('detail', onlineId)
  assert.equal(model.view().detail.hasRecipe, true)
  model.action('backDetail')
  model.action('save', onlineId)
  model.action('exclude', '鸡蛋')
  assert.equal(model.view().library.length, 0)
  assert.equal(model.view().recommendEmpty, true)
  assert.equal(model.view().canDrawSaved, false)
})

test('线上菜的菜名用于显示，稳定 ID 仍用于路由和选餐', () => {
  const model = new Model(undefined, undefined, { demoDelivery: true })
  const data = catalog()
  const name = data.foods[0].name
  data.recipes[0].shops.meituan = [{ name: '线上平台示例', price: 18, minutes: 25 }]
  data.foods.push({ ...data.foods[0], id: 'another-dish', name: '另一道菜' })
  data.recipes.push({ ...data.recipes[0], id: 'another-dish' })
  model.setCatalog(parse(data))
  model.action('confirmRecommend')
  assert(model.view().recommendPhotos.some(photo => photo.id === onlineId && photo.name === name))
  assert.equal(model.view().recommendPrev, name)
  model.openResult('dish', onlineId)
  model.action('recipe', onlineId)
  assert.equal(model.view().recipeDetail.name, name)
  assert.equal(model.view().recipeDetail.id, onlineId)
  model.action('backRecipe')
  model.action('delivery', onlineId)
  model.action('demoStore', '线上平台示例')
  assert.equal(model.view().deliveryDish.name, name)
  assert.equal(model.view().deliveryDish.id, onlineId)
  assert(model.view().deliveryNotice.includes(name))
  model.action('confirmMeal', onlineId)
  assert.equal(model.state.history[0].id, onlineId)
})

test('已打开的菜谱跨发布保留份数、勾选和同一次选餐的备料进度', () => {
  const model = new Model()
  assert.equal(typeof model.setCatalog, 'function')
  model.setCatalog(parse(catalog()))
  model.action('confirmRecommend')
  model.action('recipe', onlineId)
  const first = model.view().recipeDetail.preparation.items[0]
  model.action('prepServings', '1')
  model.action('prepCheck', first.id)

  const update = catalog('2')
  update.recipes[0].ingredients[0].amount *= 2
  update.recipes.unshift(structuredClone(sampleRecipe))
  update.foods.unshift(structuredClone(sampleFood))
  model.setCatalog(parse(update))
  const opened = model.view().recipeDetail.preparation
  assert.equal(opened.servings, sampleRecipe.servings + 1)
  assert.equal(opened.items[0].ready, true)

  model.action('backRecipe')
  model.action('recipe', onlineId)
  assert.equal(model.view().recipeDetail.preparation.items[0].review, true)

  model.action('backRecipe')
  model.action('recipe', onlineId)
  model.action('exclude', '鸡蛋')
  assert(model.view().recipeDetail.restrictionMatches.includes('鸡蛋'))
  assert.equal(model.view().recipeBlocked, true)
})

test('直达菜谱先显示随包配方，收到目录后刷新正文并保留已选人份', () => {
  const model = new Model()
  model.action('recipe', sampleRecipe.id)
  model.action('prepServings', '1')
  const old = model.view().recipeDetail
  const update = catalog('fresh-recipe')
  const changed = structuredClone(sampleRecipe)
  changed.ingredients[0].amount *= 2
  changed.steps[0].instructions = '采用后台发布的第一步。'
  update.foods.push({ ...sampleFood, name: '本周番茄炒蛋' })
  update.recipes.push(changed)
  model.setCatalog(parse(update))
  const current = model.view().recipeDetail
  assert.equal(current.name, '本周番茄炒蛋')
  assert.equal(current.servings, old.servings)
  assert.equal(current.preparation.items[0].amount, old.preparation.items[0].amount * 2)
  assert.match(current.steps[0].instructions, /后台发布/)
})

test('在线外卖及附近视图只使用发布的数据，缺少门店时无示例补填', () => {
  const model = new Model(undefined, undefined, { demoDelivery: true })
  const update = catalog('published-shops')
  const food = { ...sampleFood, nearbyShops: [{ name: '发布的附近示例', distance: '500 米' }] }
  update.foods.push(food)
  update.recipes.push({ ...sampleRecipe, shops: { meituan: [{ name: '发布的平台示例', price: 23, minutes: 30 }], taobao: [], douyin: [] } })
  model.setCatalog(parse(update))
  model.action('delivery', sampleFood.id)
  assert.equal(model.view().deliveryShops[0].name, '发布的平台示例')
  model.action('platform', 'nearby')
  assert.deepEqual(model.view().nearbyShops.map(shop => shop.name), ['发布的附近示例'])
  update.version = 'shops-removed'
  delete food.nearbyShops
  update.recipes = []
  model.setCatalog(parse(update))
  assert.deepEqual(model.view().nearbyShops, [])
  model.action('platform', 'meituan')
  model.action('demoStore', sampleFood.id)
  assert.equal(model.view().deliveryNotice, '')
})

test('菜库选项和详情的口味名称跟随接口，筛选仍使用稳定值', () => {
  const model = new Model()
  const update = catalog('published-labels')
  update.foods[0].tastes = ['酸甜']
  update.uiConfig.tastes = { 酸甜: '果香酸甜' }
  model.setCatalog(parse(update))
  const view = model.view()
  assert.deepEqual(view.libCuisines.map(option => option.value), [update.foods[0].cuisine])
  assert(view.libFlavors.some(option => option.value === '酸甜' && option.label === '果香酸甜'))
  assert.equal(view.library[0].tasteLabel, '果香酸甜')
  model.action('libFlavor', '酸甜')
  assert.equal(model.view().libraryCount, 1)
})

test('下架后历史索引和名称保留，无法再从历史、清单或推荐中选择旧菜', () => {
  const model = new Model({ history: [{ key: 'legacy', id: 'unknown-id', time: 1, accepted: false }] })
  assert.equal(typeof model.setCatalog, 'function')
  model.setCatalog(parse(catalog()))
  model.openResult('dish', onlineId)
  model.action('save', onlineId)
  model.action('recipe', onlineId)
  model.action('confirmMeal', onlineId)
  const key = model.state.history[0].key

  model.setCatalog(parse({ ...catalog('2'), foods: [sampleFood], recipes: [sampleRecipe] }))
  assert.equal(model.view().recipeDetail.id, onlineId)
  assert.equal(model.view().canConfirmMeal, false)
  const restarted = new Model(model.state)
  restarted.setCatalog(parse({ ...catalog('2'), foods: [sampleFood], recipes: [sampleRecipe] }))
  const history = restarted.view().history
  assert.deepEqual(history.map(row => row.key), [key, 'legacy'])
  assert.equal(history[0].name, '线上番茄炒蛋')
  assert(history.every(row => row.blocked))
  restarted.openResult('dish', onlineId)
  assert.equal(restarted.view().resultDish, null)
  restarted.openResult('saved')
  assert.equal(restarted.view().resultDish, null)
  restarted.openResult('recommend')
  assert(!restarted.view().recommendCards.some(card => card.id === onlineId))
})

function nativePage(storage, catalogUrl = endpoint, { route = 'main', options = {}, demoDelivery = true, accountUrl = '', allowPrivacy = true } = {}) {
  const app = {}, requests = [], data = {}, navigations = [], clipboard = [], navigationTitles = [], toasts = [], authCalls = []
  const timers = new Map()
  let nextTimer = 0
  const controller = { exports: {} }
  const wx = {
    getStorageSync: key => storage.get(key),
    setStorageSync: (key, value) => storage.set(key, value),
    removeStorageSync: key => storage.delete(key),
    getSystemInfoSync: () => ({}),
    request: options => requests.push(options),
    uploadFile: options => requests.push(options),
    requirePrivacyAuthorize({ success, fail }) {
      authCalls.push('privacy')
      if (allowPrivacy) success()
      else fail()
    },
    login({ success }) { authCalls.push('login'); success({ code: 'wx-test-code' }) },
    setClipboardData: ({ data }) => clipboard.push(data),
    hideToast() {},
    showToast: ({ title }) => toasts.push(title),
    navigateTo: ({ url, complete }) => { navigations.push(url); complete() },
    pageScrollTo() {},
    setNavigationBarTitle: ({ title }) => navigationTitles.push(title),
    setNavigationBarColor() {}
  }
  const pageContext = {
    module: controller, wx, getApp: () => app, getCurrentPages: () => [page],
    setTimeout: callback => { timers.set(++nextTimer, callback); return nextTimer },
    clearTimeout: id => timers.delete(id),
    require: path => {
      if (path === '../../native-catalog') {
        const module = { exports: {} }
        runInNewContext(readFileSync(resolve(__dirname, '../miniprogram/native-catalog.js'), 'utf8'), {
          ...pageContext, module,
          require: source => source === './runtime-config' ? { catalogUrl, demoDelivery }
            : source.startsWith('./core/') ? require(join(compiled, source.split('/').pop() + '.js'))
              : require('../miniprogram/' + source)
        })
        return module.exports
      }
      if (path === '../../runtime-config') return { accountUrl }
      if (path === '../../wechat-account') return require('../miniprogram/wechat-account')
      if (path === '../../choice-storage') return require('../miniprogram/choice-storage')
      if (path === '../../native-appearance') return require('../miniprogram/native-appearance')
      return require(join(compiled, path.split('/').pop() + '.js'))
    }
  }
  runInNewContext(readFileSync(resolve(__dirname, '../miniprogram/pages/main/controller.js'), 'utf8'), pageContext)
  const page = controller.exports.createPage(route)
  page.data = data
  page.setData = next => {
    for (const [key, value] of Object.entries(next)) {
      const row = /^(library|saved|history|blacklist)\[(\d+)\](\.image)?$/.exec(key)
      if (key === 'libraryPhoto.image') data.libraryPhoto.image = value
      else if (!row) data[key] = value
      else if (row[3]) data[row[1]][Number(row[2])].image = value
      else data[row[1]][Number(row[2])] = value
    }
  }
  page.onLoad(options)
  page.onShow()
  return { page, requests, data, navigations, timers, clipboard, navigationTitles, toasts, authCalls }
}

test('微信登录由用户发起，校验会话并可退出，开发与生产会话隔离', async () => {
  const storage = new Map()
  const accountUrl = 'https://catalog.example.test/api/v1/auth/'
  const token = 'a'.repeat(32)
  const tap = (page, action, value) => page.handle({ currentTarget: { dataset: { action, value } } })
  const tick = () => new Promise(resolve => setImmediate(resolve))
  const first = nativePage(storage, endpoint, { accountUrl })
  tap(first.page, 'nav', '3')
  assert.equal(first.data.accountAvailable, true)
  assert.equal(first.data.accountSignedIn, false)
  assert.deepEqual(first.authCalls, [])
  assert.equal(first.requests.length, 1)

  tap(first.page, 'wechatLogin')
  tap(first.page, 'wechatLogin')
  assert.equal(first.data.accountPending, true)
  await tick()
  assert.deepEqual(first.authCalls, ['privacy', 'login'])
  const login = first.requests[1]
  assert.equal(login.url, accountUrl + 'wechat/')
  assert.equal(login.method, 'POST')
  assert.deepEqual(login.data, { code: 'wx-test-code' })
  login.success({ statusCode: 200, data: { token, newUser: true, profile: { nickname: '', avatar: '' } } })
  await tick()
  assert.equal(first.data.accountSignedIn, true)
  assert.equal(first.data.accountPending, false)
  assert(!JSON.stringify(first.data).includes(token))
  assert.equal(first.data.sheet, 'wechatProfile')
  first.page.chooseWechatAvatar({ detail: { avatarUrl: 'wxfile://chosen-avatar.jpg' } })
  const saving = first.page.submitWechatProfile({ detail: { value: { nickname: ' 小厨师 ' } } })
  const upload = first.requests[2]
  assert.equal(upload.url, accountUrl + 'profile/')
  assert.equal(upload.filePath, 'wxfile://chosen-avatar.jpg')
  assert.equal(upload.name, 'avatar')
  assert.deepEqual(upload.formData, { nickname: '小厨师' })
  assert.equal(upload.header.Authorization, 'Bearer ' + token)
  const profile = { nickname: '小厨师', avatar: 'data:image/jpeg;base64,AA==' }
  upload.success({ statusCode: 200, data: JSON.stringify({ profile }) })
  await saving
  assert.equal(first.data.sheet, '')
  assert.equal(first.data.accountNickname, profile.nickname)
  assert.equal(first.data.accountAvatar, profile.avatar)

  const production = nativePage(storage, endpoint, { accountUrl: 'https://catalog.example.test/prod/api/v1/auth/' })
  tap(production.page, 'nav', '3')
  assert.equal(production.data.accountSignedIn, false)
  assert.equal(production.requests.length, 1)

  const restored = nativePage(storage, endpoint, { accountUrl })
  tap(restored.page, 'nav', '3')
  const check = restored.requests[1]
  assert.equal(check.url, accountUrl + 'session/')
  assert.equal(check.header.Authorization, 'Bearer ' + token)
  check.success({ statusCode: 200, data: { authenticated: true, profile } })
  await tick()
  assert.equal(restored.data.accountSignedIn, true)
  assert.equal(restored.data.accountNickname, profile.nickname)
  assert.equal(restored.data.accountAvatar, profile.avatar)
  tap(restored.page, 'wechatLogout')
  const logout = restored.requests[2]
  assert.equal(logout.url, accountUrl + 'logout/')
  assert.equal(logout.header.Authorization, 'Bearer ' + token)
  logout.success({ statusCode: 204 })
  await tick()
  assert.equal(restored.data.accountSignedIn, false)
  assert.equal(restored.data.accountNickname, '')
  assert.equal(restored.data.accountAvatar, '')
  assert.equal(nativePage(storage, endpoint, { accountUrl }).data.accountSignedIn, false)
})

test('拒绝登录所需隐私授权后仍可使用小程序，且不请求登录接口', async () => {
  const app = nativePage(new Map(), endpoint, { accountUrl: 'https://catalog.example.test/api/v1/auth/', allowPrivacy: false })
  app.page.handle({ currentTarget: { dataset: { action: 'wechatLogin' } } })
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(app.authCalls, ['privacy'])
  assert.equal(app.requests.length, 1)
  assert.equal(app.data.accountSignedIn, false)
  assert.deepEqual(app.toasts, ['同意隐私保护指引后可登录'])
})

test('微信原生栏标题随四个主栏目切换', () => {
  const { page, navigationTitles } = nativePage(new Map())
  for (const value of ['1', '2', '3', '0']) {
    page.handle({ currentTarget: { dataset: { action: 'nav', value } } })
  }
  assert.deepEqual(navigationTitles, ['首页', '菜品库', '历史和清单', '我的', '首页'])
})

test('生产端外卖和附近入口只提示暂未开放', () => {
  const { page, data, navigations, toasts } = nativePage(new Map(), endpoint, {
    route: 'result', options: { mode: 'dish', value: encodeURIComponent('番茄鸡蛋盖饭') }, demoDelivery: false
  })
  const current = data.resultDish.id
  for (const action of ['delivery', 'nearby']) {
    page.handle({ currentTarget: { dataset: { action, value: current } } })
  }
  assert.deepEqual(toasts, ['外卖与附近商家暂未开放', '外卖与附近商家暂未开放'])
  assert.deepEqual(navigations, [])
  assert.equal(data.resultDish.id, current)
  assert.equal(data.deliveryOpen, false)
  assert.equal(page.model.state.history.length, 0)
})

test('旧外卖分享路径显示未开放页面，不能加载示例门店或确认选餐', () => {
  const { page, data } = nativePage(new Map(), endpoint, {
    route: 'delivery', options: { id: encodeURIComponent('麻婆豆腐'), view: 'nearby' }, demoDelivery: false
  })
  assert.equal(data.deliveryOpen, true)
  assert.equal(data.deliveryAvailable, false)
  assert.equal(page.model.deliveryOpen, false)
  assert.equal(data.deliveryDish, null)
  assert.equal(data.canConfirmMeal, false)
})

test('原生关于页在读取旧版线上文案后仍显示作者信息并能复制邮箱', () => {
  const { page, requests, data, clipboard } = nativePage(new Map())
  requests[0].success({ statusCode: 200, data: { ...catalog(), uiConfig: {
    text: { profileHeading: '我的用餐偏好', version: '0.1.0' }
  } } })
  const tap = (action, value) => page.handle({ currentTarget: { dataset: { action, value } } })
  tap('nav', '3')
  tap('sheet', 'about')
  assert.equal(data.sheet, 'about')
  assert.equal(data.copy.profileHeading, '我的饭桌')
  assert.equal(data.copy.aboutAuthor, '河为灰')
  assert.equal(data.copy.aboutDeveloperRole, '个人开发者')
  assert.equal(data.copy.aboutDisclaimer, '免责声明')
  tap('copyContact', data.copy.aboutEmail)
  assert.deepEqual(clipboard, ['1181354012@qq.com'])
  assert.equal(data.sheet, 'about')
})

test('原生首页轮播由侧图或横向滑动触发，前后环绕且无自动计时', () => {
  const storage = new Map()
  const { page, data, timers } = nativePage(storage)
  const active = () => data.homeBannerSlides.find(slide => slide.active).id
  const tap = value => page.handle({ currentTarget: { dataset: { action: 'homeBannerStep', value } } })
  const swipe = (x, y) => {
    page.startCarouselSwipe({ currentTarget: { dataset: { carousel: 'home' } }, touches: [{ clientX: 150, clientY: 150 }] })
    page.endCarouselSwipe({ touches: [], changedTouches: [{ clientX: x, clientY: y }] })
  }
  assert.equal(active(), 'duo')
  assert.equal(data.homeBannerSlides.find(slide => slide.active).src, '/assets/home-banner-duo.jpg')
  assert.equal(timers.size, 0)
  tap('-1')
  assert.equal(active(), 'saved')
  swipe(70, 150)
  assert.equal(active(), 'duo')
  swipe(140, 220)
  assert.equal(active(), 'duo')
  tap('1')
  assert.equal(active(), 'feast')
  assert.equal(data.homeBannerSlides.find(slide => slide.active).src, 'https://yokry.com/app-media/v1/assets/home-banner-feast.jpg')
  assert.equal(storage.has('easy-choose-prototype-v1'), false)
  assert.equal(timers.size, 0)
})

test('原生「我的」头像入口打开独立分包页面', () => {
  const { page, data, navigations } = nativePage(new Map())
  assert(data.settings.some(item => item.key === 'avatars' && item.title === '头像'))
  page.handle({ currentTarget: { dataset: { action: 'sheet', value: 'avatars' } } })
  assert.deepEqual(navigations, ['/subpackages/avatars/index'])
  assert.equal(page.model.sheet, '')
})

test('原生在菜品库触底才追加菜品，配图失败时回退本地图标', () => {
  const { page, data } = nativePage(new Map())
  const tap = (action, value) => page.handle({ currentTarget: { dataset: { action, value } } })
  page.loadMoreLibrary()
  assert.equal(data.library.length, 36)
  tap('nav', '1')
  const first = data.library[0]
  assert.equal(first.image, 'https://yokry.com/app-media/v1/assets/dish-rice-01.jpg')
  tap('previewLibraryPhoto', first.id)
  assert.equal(data.sheet, 'libraryPhoto')
  assert.equal(data.libraryPhoto.image, first.image)
  page.coverImageError({ currentTarget: { dataset: { cover: 'libraryPhoto', source: first.image } } })
  assert.equal(data.libraryPhoto.image, '/assets/book-open-ink.png')
  tap('close', '')
  assert.equal(data.libraryPhoto, null)
  tap('sheet', 'libFilters')
  page.loadMoreLibrary()
  assert.equal(data.library.length, 36)
  tap('close', '')
  page.libraryImageError({ currentTarget: { dataset: { list: 'library', index: 0, id: first.id, source: first.image } } })
  assert.equal(data.library[0].image, first.icon)
  page.loadMoreLibrary()
  assert.equal(data.library.length, data.libraryCount)
  assert.equal(data.libraryMore, false)
  page.loadMoreLibrary()
  assert.equal(data.library.length, data.libraryCount)
})

test('历史和清单的三个列表共用菜图预览与回退，并从本机分批追加', () => {
  const { page, data, requests, navigations } = nativePage(new Map())
  const ids = foods.map(food => food.id)
  const time = Date.now()
  page.model.state.saved = ids
  page.model.state.history = ids.map((id, index) => ({ id, key: `meal-${index}`, time }))
  const blacklistedIds = [...ids.slice(0, 2), ...Array.from({ length: 38 }, (_, index) => '已下架菜品-' + index)]
  page.model.state.blacklist = blacklistedIds.map(id => ({ id, name: id }))
  const tap = (action, value) => page.handle({ currentTarget: { dataset: { action, value } } })
  tap('nav', '2')
  for (const [section, list] of [['清单', 'saved'], ['历史', 'history'], ['黑名单', 'blacklist']]) {
    tap('section', section)
    assert.equal(data.activityList, list)
    const visibleIds = list === 'blacklist' ? blacklistedIds : ids.slice(2)
    assert.equal(data.activityCounts[list], visibleIds.length)
    assert.deepEqual(Array.from(data[list], row => row.id), visibleIds.slice(0, 36))
    const first = data[list][0]
    tap('previewLibraryPhoto', first.id)
    assert.equal(data.libraryPhoto.image, first.image)
    tap('close', '')
    page.libraryImageError({ currentTarget: { dataset: { list, index: 0, id: first.id, source: first.image } } })
    assert.equal(data[list][0].image, first.icon)
    const requestCount = requests.length
    page.loadMoreActivity()
    assert.deepEqual(Array.from(data[list], row => row.id), visibleIds)
    assert.equal(data[list][0].image, first.icon)
    assert.equal(data.activityMore, false)
    assert.equal(requests.length, requestCount)
  }
  assert.deepEqual(navigations, [])
})

test('原生菜品库上滑按发布位置请求一批，合并成功响应并能从缓存继续', () => {
  const version = 'a'.repeat(64)
  const onlineFoods = [...foods, ...foods.map(food => ({ ...food, id: '扩充-' + food.id }))]
  const { page, requests, data } = nativePage(new Map())
  requests[0].success({ statusCode: 200, header: { 'X-Catalog-Pagination': '1' },
    data: { schemaVersion: 1, version, foods: onlineFoods, recipes, uiConfig: {} } })
  page.handle({ currentTarget: { dataset: { action: 'nav', value: '1' } } })
  const firstRow = data.library[0]
  page.loadMoreLibrary()
  page.loadMoreLibrary()
  assert.equal(requests.length, 2)
  assert.equal(data.library.length, 36)
  assert.equal(data.libraryLoading, true)
  const url = new URL(requests[1].url)
  assert.equal(url.pathname, '/api/v1/catalog/page/')
  assert.equal(url.searchParams.get('version'), version)
  assert.deepEqual(url.searchParams.get('positions').split(',').map(Number), Array.from({ length: 36 }, (_, index) => index + 36))
  const pageFoods = onlineFoods.slice(36, 72).map(item => ({ ...item, description: '分页返回的菜品简介' }))
  requests[1].success({ statusCode: 200, data: { schemaVersion: 1, version, foods: pageFoods } })
  assert.equal(data.library.length, 72)
  assert.equal(data.libraryLoading, false)
  assert.equal(data.library[0], firstRow)
  assert.equal(data.library[36].description, '分页返回的菜品简介')

  page.loadMoreLibrary()
  page.search({ detail: { value: '番茄鸡蛋盖饭' } })
  const filtered = data.library.map(item => item.id)
  requests[2].fail()
  assert.deepEqual(data.library.map(item => item.id), filtered)
  assert.equal(data.libraryLoading, false)
  page.search({ detail: { value: '' } })
  page.loadMoreLibrary()
  requests[3].fail()
  assert.equal(data.library.length, 72)
  assert.equal(data.libraryLoading, false)
})

test('旧后台或暂缺分页路由时从完整目录继续加载，不重复请求 404', () => {
  const version = 'a'.repeat(64)
  const onlineFoods = [...foods, ...foods.map(food => ({ ...food, id: '扩充-' + food.id }))]
  for (const header of [{}, { 'x-catalog-pagination': '1' }]) {
    const { page, requests, data } = nativePage(new Map())
    requests[0].success({ statusCode: 200, header,
      data: { schemaVersion: 1, version, foods: onlineFoods, recipes, uiConfig: {} } })
    page.handle({ currentTarget: { dataset: { action: 'nav', value: '1' } } })
    page.loadMoreLibrary()
    const expectedRequests = Object.keys(header).length ? 2 : 1
    assert.equal(requests.length, expectedRequests)
    if (expectedRequests === 2) requests[1].success({ statusCode: 404, data: '<html>Not Found</html>' })
    assert.equal(data.library.length, 72)
    assert.equal(data.libraryLoading, false)
    page.loadMoreLibrary()
    assert.equal(data.library.length, 108)
    assert.equal(data.libraryMore, true)
    assert.equal(requests.length, expectedRequests)
  }
})

test('分页只接受当前发布版本、预期菜品顺序和受信图片地址', () => {
  const version = 'a'.repeat(64)
  const page = { schemaVersion: 1, version, foods: [catalog().foods[0]] }
  assert.match(libraryPageUrl(endpoint, version, [36, 37]), /\/catalog\/page\/\?version=[a-f0-9]{64}&positions=36,37$/)
  assert.equal(libraryPageUrl(endpoint, 'offline-1', [36]), '')
  assert.equal(parseLibraryPage(page, endpoint, version, [onlineId])[0].id, onlineId)
  assert.equal(parseLibraryPage(page, endpoint, 'b'.repeat(64), [onlineId]), undefined)
  assert.equal(parseLibraryPage(page, endpoint, version, ['other']), undefined)
  assert.equal(parseLibraryPage({ ...page, foods: [{ ...page.foods[0], image: 'https://elsewhere.test/dish.jpg' }] },
    endpoint, version, [onlineId]), undefined)
})

test('原生页面回退到缓存或随包目录，空响应、超时和不安全请求地址不覆盖目录', () => {
  const storage = new Map()
  const initial = nativePage(storage)
  assert.equal(initial.data.libraryCount, foods.length)
  assert.equal(initial.data.library.length, 36)
  assert.equal(initial.requests.length, 1)
  assert.equal(initial.requests[0].url, endpoint)
  assert.equal(initial.requests[0].timeout, 5000)
  initial.requests[0].success({ statusCode: 200, data: catalog() })
  assert.equal(initial.data.library[0].id, onlineId)

  const restarted = nativePage(storage)
  assert.equal(restarted.data.library[0].id, onlineId)
  restarted.requests[0].success({ statusCode: 200, data: { ...catalog('2'), foods: [] } })
  assert.equal(restarted.data.library[0].id, onlineId)
  assert.equal(nativePage(storage).data.library[0].id, onlineId)
  assert.equal(nativePage(new Map()).data.libraryCount, foods.length)

  const http = nativePage(storage, endpoint.replace('https:', 'http:'))
  assert.equal(http.requests.length, 0)
  assert.equal(http.data.libraryCount, foods.length)
})

async function browserPreview(url, storage, response) {
  const location = new URL(url)
  const requests = []
  const app = { dataset: {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] }
  const document = {
    getElementById: id => id === 'app' ? app : {},
    body: { dataset: {}, style: {}, classList: { toggle() {} } },
    addEventListener() {}
  }
  const shell = readFileSync(resolve(__dirname, '../scripts/preview-shell.html'), 'utf8')
    .split('<script>')[1].split('</script>')[0]
    .replace('/*MODULES*/', [
      'modules["./model"] = requireCore("model");',
      'modules["./online-catalog"] = requireCore("online-catalog");'
    ].join(' '))
    .replace('/*ASSETS*/', '{}')
    .replace('/*TEMPLATE*/', 'JSON.stringify(data)')
  const context = {
    location, document, URL, AbortController, Date, setTimeout, clearTimeout,
    window: { addEventListener() {} },
    history: { state: null },
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value)
    },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    requireCore: name => require(join(compiled, name + '.js')),
    fetch(endpoint, options) {
      const uri = new URL(endpoint, location.href)
      requests.push({ uri, options })
      return Promise.resolve(uri.pathname.endsWith('/api/v1/catalog/')
        ? response(uri)
        : { ok: true, json: async () => ({ text: { homeTitle: '本地文案' } }) })
    }
  }
  const exposedAsset = runInNewContext(shell + '\nasset', context)
  await new Promise(resolve => setImmediate(resolve))
  return { data: JSON.parse(app.innerHTML), requests, asset: exposedAsset }
}

test('HTTP 预览只读本站菜库，使用已验证配图和文案，坏响应时沿用上次目录', async () => {
  const storage = new Map()
  const previewUrl = 'https://catalog.example.test/preview/'
  const loaded = await browserPreview(previewUrl, storage, () => ({ ok: true, json: async () => catalog() }))
  assert(loaded.requests.some(({ uri }) => uri.href === endpoint))
  assert(loaded.requests.every(({ uri }) => uri.origin === new URL(previewUrl).origin))
  assert.equal(loaded.data.library[0].id, onlineId)
  assert.equal(loaded.data.copy.homeTitle, '本周新菜单')
  assert.equal(loaded.asset(loaded.data.library[0].image), catalog().foods[0].image)

  const cached = await browserPreview(previewUrl, storage, () => ({
    ok: true, json: async () => { throw new SyntaxError('无效 JSON') }
  }))
  assert.equal(cached.data.library[0].id, onlineId)
  assert.equal(cached.data.copy.homeTitle, '本周新菜单')

  const localServer = await browserPreview('http://127.0.0.1:8765/', new Map(),
    () => ({ ok: false }))
  assert.equal(localServer.data.libraryCount, foods.length)
  assert.equal(localServer.data.copy.homeTitle, '本地文案')

  const offline = await browserPreview('file:///tmp/index.html', storage, () => ({ ok: false }))
  assert.equal(offline.data.libraryCount, foods.length)
  assert.equal(offline.requests.length, 0)
})

test('浏览器普通和生产预览不共享目录缓存，本地代理只接受指定线上域名的图片', async () => {
  const storage = new Map()
  const ordinary = await browserPreview('http://127.0.0.1:8765/', storage, () => {
    const result = catalog('ordinary')
    result.foods[0].image = result.recipes[0].image = 'https://yokry.com/static/assets/tomato.jpg'
    return { ok: true, json: async () => result }
  })
  assert.equal(ordinary.data.library[0].name, '线上番茄炒蛋')
  const production = await browserPreview('http://127.0.0.1:8765/prod/', storage, () => ({ ok: false }))
  assert(production.requests.some(({ uri }) => uri.pathname === '/prod/api/v1/catalog/'))
  assert(!production.data.library.some(food => food.id === onlineId))
  const untrusted = await browserPreview('http://127.0.0.1:8765/', new Map(), () => ({
    ok: true, json: async () => catalog('untrusted')
  }))
  assert(!untrusted.data.library.some(food => food.id === onlineId))
})
