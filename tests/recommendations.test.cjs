const assert = require('node:assert/strict')
const { existsSync, mkdtempSync, readFileSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { dirname, join, resolve } = require('node:path')
const { execFileSync } = require('node:child_process')
const { test, after } = require('node:test')
const { createContext, runInContext } = require('node:vm')

const compiled = mkdtempSync(join(tmpdir(), 'easy-choose-test-'))
after(() => rmSync(compiled, { recursive: true, force: true }))
execFileSync('tsc', [
  resolve(__dirname, '../miniprogram/core/model.ts'),
  '--module', 'commonjs', '--target', 'es2019', '--strict', '--outDir', compiled
], { stdio: 'inherit' })
const { Model } = require(join(compiled, 'model.js'))
const { foods, matchesFoodTypes, matchesTastes } = require(join(compiled, 'catalog.js'))
const { recipes } = require(join(compiled, 'recipes.js'))

test('缺少 ES2019 集合方法时仍可冷启动并恢复旧偏好', () => {
  const runtime = createContext()
  runInContext('Array.prototype.flatMap = undefined; Object.fromEntries = undefined', runtime)
  const modules = new Map()
  function load(filename) {
    if (modules.has(filename)) return modules.get(filename)
    const exports = {}
    modules.set(filename, exports)
    const source = readFileSync(filename, 'utf8')
    const init = runInContext(`(function (exports, require) {\n${source}\n})`, runtime, { filename })
    init(exports, name => load(resolve(dirname(filename), name + '.js')))
    return exports
  }
  const { Model: CompatibleModel } = load(join(compiled, 'model.js'))
  const fresh = new CompatibleModel()
  assert.equal(fresh.view().nav.length, 4)
  assert.equal(fresh.view().libraryCount, foods.length)
  const restored = new CompatibleModel({ excluded: ['蒜'], saved: [foods[0].id] })
  assert.equal(restored.state.excluded.join(','), '蒜')
  restored.action('recipe', foods[0].id)
  assert.equal(restored.view().recipeDetail.id, foods[0].id)
})

test('外观主题可一键保存，固定配色和旧偏好按预期恢复', () => {
  const model = new Model({ theme: 'system', excluded: ['蒜'] })
  assert.equal(model.view(false).themeClass, 'light')
  assert.equal(model.view(true).themeClass, 'dark')
  assert.deepEqual(model.view().themeOptions.map(option => option.key),
    ['system', 'light', 'dark', 'pepper', 'celadon', 'night'])
  for (const key of ['light', 'dark', 'pepper', 'celadon', 'night']) {
    model.action('theme', key)
    model.action('theme', 'invalid')
    const restored = new Model(JSON.parse(JSON.stringify(model.state)))
    assert.equal(restored.state.theme, key)
    assert.deepEqual(restored.state.excluded, ['蒜'])
    assert.equal(restored.view(false).themeClass, restored.view(true).themeClass)
    assert(restored.view().themeClass.split(' ').includes(key))
    assert.deepEqual(restored.view().themeOptions.filter(option => option.on).map(option => option.key), [key])
  }
  assert.equal(new Model({ theme: 'invalid' }).state.theme, 'system')
  model.action('clearAll')
  assert.equal(model.state.theme, 'system')
})

test('菜品库切换大卡片保留查询、忌口和菜品，布局偏好可恢复', () => {
  const model = new Model({ excluded: ['蒜'] })
  model.action('nav', '1')
  model.query = '番茄'
  model.action('libType', '饭类')
  model.action('libCuisine', '家常菜')
  const library = model.view().library.map(food => food.id)
  assert(library.length > 0)
  assert.equal(model.view().libraryFilterCount, 2)
  assert.equal(model.view().libraryLayout, 'list')
  model.action('libraryToggleLayout')
  model.action('libraryLayout', 'invalid')
  assert.equal(model.view().libraryLayout, 'cards')
  assert.equal(model.view().query, '番茄')
  assert.equal(model.view().libraryFilterCount, 2)
  assert.deepEqual(model.view().library.map(food => food.id), library)
  assert.deepEqual(model.state.excluded, ['蒜'])
  assert.equal(new Model(JSON.parse(JSON.stringify(model.state))).view().libraryLayout, 'cards')
  assert.equal(new Model({ libraryLayout: 'invalid' }).view().libraryLayout, 'list')
  model.action('libraryToggleLayout')
  assert.equal(model.view().libraryLayout, 'list')
})

test('我的头像使用内置单人形象并记住本机选择', () => {
  const model = new Model({ excluded: ['蒜'] })
  const original = model.view().profileAvatarImage
  assert.match(original, /profile-avatar-hero\.jpg$/)
  model.action('sheet', 'profileAvatar')
  assert.deepEqual(model.view().profileAvatarOptions.map(({ id, on }) => [id, on]), [['hero', true], ['heroine', false]])
  model.action('selectProfileAvatar', '/missing.jpg')
  assert.equal(model.view().sheet, 'profileAvatar')
  assert.equal(model.view().profileAvatarImage, original)
  model.action('selectProfileAvatar', 'heroine')
  assert.equal(model.view().sheet, '')
  assert.match(model.view().profileAvatarImage, /profile-avatar-heroine\.jpg$/)
  assert.deepEqual(model.state.excluded, ['蒜'])
  const restored = new Model(JSON.parse(JSON.stringify(model.state)))
  assert.equal(restored.view().profileAvatarImage, model.view().profileAvatarImage)
  restored.action('clearAll')
  assert.equal(restored.view().profileAvatarImage, original)
  assert.equal(new Model({ profileAvatar: 'unknown' }).view().profileAvatarImage, original)
})

test('首页横幅双向首尾衔接，左右始终有不同的图片且不写入选餐状态', () => {
  const model = new Model()
  const slides = () => model.homeBannerView().homeBannerSlides
  const active = () => slides().find(slide => slide.active).id
  const saved = JSON.stringify(model.state)
  assert.equal(active(), 'duo')
  assert.equal(slides().length, 5)
  for (const current of ['duo', 'feast', 'flavors', 'prep', 'saved']) {
    assert.equal(active(), current)
    const visible = slides().filter(slide => ['left', 'front', 'right'].includes(slide.position))
    assert.deepEqual(visible.map(slide => slide.position), ['left', 'front', 'right'])
    assert.equal(new Set(visible.map(slide => slide.id)).size, 3)
    model.action('homeBannerStep', '1')
  }
  assert.equal(active(), 'duo')
  model.action('homeBannerStep', '-1')
  assert.equal(active(), 'saved')
  model.action('homeBannerStep', '?')
  assert.equal(active(), 'saved')
  assert.equal(JSON.stringify(model.state), saved)
})

function modelWithRecipes(selection, state) {
  const model = new Model(state)
  model.setCatalog({ schemaVersion: 1, version: 'recipe-test-fixture', foods, recipes: selection, uiConfig: {} })
  return model
}

test('每道菜都有单独的本地配图和风味简介', () => {
  assert.equal(new Set(foods.map(food => food.image)).size, foods.length)
  for (const food of foods) {
    assert(food.image.startsWith('/assets/'), food.name + ' 未配置配图')
    assert(['../miniprogram', '../data/app-media'].some(directory =>
      existsSync(resolve(__dirname, directory + food.image))), food.name + ' 的配图不存在')
    assert(food.description.trim(), food.name + ' 未填写风味简介')
  }
})

test('基础目录的每道菜和已展示的分类均可打开完整菜谱', () => {
  assert.equal(recipes.length, foods.length)
  const recipeIds = new Set(recipes.map(recipe => recipe.id))
  assert.equal(recipeIds.size, foods.length)
  const model = new Model()
  for (const food of foods) {
    assert(recipeIds.has(food.id), food.id + ' 缺少完整菜谱')
    model.action('recipe', food.id)
    const { recipeDetail } = model.view()
    assert.equal(recipeDetail?.id, food.id)
    assert(recipeDetail.energy > 0)
    assert(recipeDetail.tools.length > 0)
    assert(recipeDetail.steps.length >= 2, food.id + ' 做法过少')
    for (const step of recipeDetail.steps) {
      assert.doesNotMatch(step.instructions, /\{[a-z-]+(?::[a-z]+)?\}/, food.id + ' 的步骤包含未解析的备料引用')
    }
    model.action('backRecipe')
  }
  model.action('toggleTypes')
  const { groupOptions, typeSections } = model.view()
  for (const type of [...groupOptions, ...typeSections.flatMap(section => section.items)]) {
    assert(foods.some(food => recipeIds.has(food.id) && matchesFoodTypes(food, [type.value])), type.value + ' 缺少完整菜谱')
  }
})

test('文案覆盖只改变展示，保留口味、类型与底栏的操作标识', () => {
  const model = new Model(undefined, {
    text: { homeTitle: '今晚吃什么', homeConfirm: '开始推荐', navLibrary: '找菜', libraryEmpty: '这里没有搜到菜' },
    tastes: { 辣: '微微辣', 酸: '' },
    types: { 饭类: '米饭主食' }
  })
  const { copy, recommendTastes, groupOptions, nav } = model.view()
  assert.equal(copy.homeTitle, '今晚吃什么')
  assert.equal(copy.homeConfirm, '开始推荐')
  assert.equal(copy.libraryEmpty, '这里没有搜到菜')
  assert.equal(nav[1].name, '找菜')
  assert.equal(nav[1].id, 1)
  assert.equal(recommendTastes.find(taste => taste.value === '辣').label, '微微辣')
  assert.equal(recommendTastes.find(taste => taste.value === '酸').label, '酸一点')
  assert.equal(groupOptions.find(type => type.value === '饭类').label, '米饭主食')
  model.action('recommendTaste', '辣')
  model.action('selectType', '饭类')
  assert.deepEqual(model.state.flavors, ['辣'])
  assert.deepEqual(model.state.foodTypes, ['饭类'])
})

test('六个常用类型都有新补的完整菜谱，步骤与备料一起换算', () => {
  const names = ['香煎豆腐饭', '葱油拌面', '小米南瓜粥', '番茄炒蛋', '菌菇豆腐锅', '葱油饼']
  const model = new Model()
  for (const name of names) {
    model.action('recipe', name)
    const { recipeDetail } = model.view()
    assert.equal(recipeDetail?.id, name)
    assert(recipeDetail.steps.length >= 3)
    assert(recipeDetail.energy > 0)
    assert(recipeDetail.preparation.groups.some(group => group.key === 'tools'))
    const first = recipeDetail.preparation.items[0]
    const steps = recipeDetail.steps.map(step => step.instructions).join(' ')
    assert(steps.includes(first.amountLabel), name + ' 首份用量未进入做法')
    assert.doesNotMatch(steps, /\{[a-z-]+(?::[a-z]+)?\}/)
    model.action('prepServings', '1')
    const scaled = model.view().recipeDetail
    assert(scaled.preparation.items[0].amount > first.amount)
    assert(scaled.steps.some(step => step.instructions.includes(scaled.preparation.items[0].amountLabel)))
    model.action('backRecipe')
  }
  const doesNotEatEggs = new Model({ excluded: ['鸡蛋'] })
  doesNotEatEggs.action('recipe', '番茄炒蛋')
  assert.equal(doesNotEatEggs.view().recipeDetail.preparation.items.find(item => item.id === 'egg').restrictionLabel, '鸡蛋')
})

test('勾选时留在首页，确定后才生成推荐，返回保留口味', () => {
  const model = new Model({ foodTypes: ['面或粉'] })
  model.action('recommendTaste', '辣')
  model.action('recommendTaste', '酸')
  assert.equal(model.view().recommendOpen, false)
  assert.equal(model.view().recommendCurrent, null)
  model.action('confirmRecommend')
  assert.equal(model.view().recommendOpen, true)
  assert.equal(model.view().recommendCurrent.id, '酸辣粉')
  model.action('backRecommend')
  assert.equal(model.view().recommendOpen, false)
  assert.deepEqual(model.state.flavors, ['辣', '酸'])
  assert.equal(model.view().recommendCurrent, null)
})

test('首页展示完整口味，酸和辣可同时勾选并逐个取消', () => {
  const model = new Model()
  assert.deepEqual(model.view().recommendTastes.map(taste => taste.value),
    ['辣', '酸', '甜', '麻', '清淡', '浓香', '酸甜', '不辣', 'any'])
  assert.equal(model.view().recommendTastes.find(taste => taste.value === 'any').on, true)
  model.action('recommendTaste', '辣')
  model.action('confirmRecommend')
  const spicy = recipes.filter(recipe => matchesTastes(recipe.tones, ['辣']))
  assert.deepEqual(model.view().recommendCards.map(card => card.id), spicy.map(recipe => recipe.id))
  model.action('recommendTaste', '酸')
  assert.deepEqual(model.view().recommendTastes.filter(taste => taste.on).map(taste => taste.value), ['辣', '酸'])
  assert.deepEqual(model.view().recommendCards.map(card => card.id), spicy
    .filter(recipe => matchesTastes(recipe.tones, ['酸'])).map(recipe => recipe.id))
  model.action('recommendTaste', '酸')
  assert.equal(model.view().recommendCards.length, spicy.length)
})

test('按类型抽菜保留口味和忌口，恢复上次候选时不写历史', () => {
  const model = new Model({ flavors: ['辣', '酸'], excluded: ['花生'] })
  model.openRandomResult('面或粉')
  assert.equal(model.view().resultMode, 'random')
  assert.equal(model.view().randomEmpty, true)
  assert.equal(model.state.history.length, 0)

  model.action('exclude', '花生')
  model.action('draw', 'all')
  assert.equal(model.view().result.id, '酸辣粉')
  const draft = model.resultDraft()
  model.action('backRecommend')
  assert.equal(model.view().result, null)
  assert.deepEqual(model.state.flavors, ['辣', '酸'])
  assert.deepEqual(model.state.foodTypes, ['面或粉'])

  model.openRandomResult('面或粉', draft)
  assert.equal(model.view().result.id, '酸辣粉')
  assert.equal(model.state.history.length, 0)
  model.action('backRecommend')
  model.action('exclude', '花生')
  model.openRandomResult('面或粉', draft)
  assert.equal(model.view().randomEmpty, true)
  assert.equal(model.state.history.length, 0)
})

test('首页类型默认单选，展开后可多选，返回单选保留最近选择', () => {
  const model = new Model()
  assert.equal(model.view().groupOptions.length, 6)
  assert.equal(model.view().multiType, false)
  model.action('selectType', '饭类')
  model.action('selectType', '小吃')
  assert.deepEqual(model.state.foodTypes, ['小吃'])
  assert.equal(model.view().resultMode, '')
  model.action('toggleTypes')
  assert.equal(model.view().groupOptions.length, 7)
  assert.equal(model.view().typeSections.flatMap(section => section.items).length, 8)
  model.action('setTypeMode', 'multi')
  model.action('selectType', '粥类')
  assert.deepEqual(model.state.foodTypes, ['小吃', '粥类'])
  model.action('toggleTypes')
  assert.equal(model.view().groupOptions.length, 6)
  assert.equal(model.view().collapsedTypeCount, 1)
  model.action('setTypeMode', 'single')
  assert.deepEqual(model.state.foodTypes, ['粥类'])
  model.action('selectType', 'any')
  assert.deepEqual(model.state.foodTypes, [])
})

test('主分类与子类分层展示，旧蒸菜筛选可读取且仅出现一次', () => {
  const model = new Model({ foodTypes: ['蒸菜'] })
  assert.equal(model.view().collapsedTypeCount, 1)
  model.action('toggleTypes')
  const { groupOptions, typeSections } = model.view()
  assert.deepEqual(groupOptions.map(option => option.value), ['饭类', '面或粉', '粥或汤', '炒菜', '锅物', '小吃', '蒸菜'])
  assert(groupOptions.find(option => option.value === '蒸菜').on)
  assert.deepEqual(typeSections.find(section => section.value === '饭类').items.map(option => option.value), ['盖饭', '炒饭'])
  assert(!typeSections.flatMap(section => section.items).some(option => option.value === '蒸菜'))
  assert.deepEqual(model.pool().map(food => food.id), ['清蒸鲈鱼', '虾饺'])
})

test('全量目录显示有菜的新增主类，菜库复用类别判断和忌口', () => {
  const model = new Model({ excluded: ['鸡蛋'] })
  const original = foods.find(food => food.id === '香煎豆腐饭')
  const online = { ...original, id: '试用凉菜', name: '试用凉菜', type: '凉菜', group: 6 }
  model.setCatalog({ version: 'typed-test', foods: [...foods, online], recipes, uiConfig: {} })
  model.action('toggleTypes')
  assert(model.view().groupOptions.some(option => option.value === '凉菜'))
  assert(!model.view().groupOptions.some(option => option.value === '烘焙'))
  model.action('libType', '盖饭')
  assert(model.view().library.some(food => food.id === original.id))
  assert(!model.view().library.some(food => food.id === '番茄鸡蛋盖饭'))
})

test('菜库分批显示，搜索及筛选始终覆盖全量并重置显示上限', () => {
  const model = new Model()
  assert.equal(model.view().libraryCount, foods.length)
  assert.equal(model.view().library.length, 36)
  assert(model.view().libraryMore)
  model.action('moreLibrary')
  assert.equal(model.view().library.length, foods.length)
  assert(!model.view().libraryMore)
  const last = foods[foods.length - 1]
  model.query = last.name
  assert.deepEqual(model.view().library.map(dish => dish.id), [last.id])
  model.query = ''
  assert.equal(model.view().library.length, 36)
  model.action('moreLibrary')
  model.action('libType', '汤面')
  assert(model.view().library.every(food => matchesFoodTypes(food, ['汤面'])))
  model.action('libType', '汤面')
  assert.equal(model.view().library.length, 36)
})

test('来源未给热量的菜谱保留说明且不会显示零千卡', () => {
  const model = new Model()
  const food = foods[0]
  const original = recipes.find(recipe => recipe.id === food.id)
  const recipe = { ...original, energyNote: '原菜谱未提供热量。', ingredients: original.ingredients.map(item => ({ ...item, kcalPer100g: 0 })) }
  model.setCatalog({ version: 'energy-test', foods, recipes: [recipe], uiConfig: {} })
  model.action('detail', food.id)
  assert.equal(model.view().detailRecipe.energy, null)
  model.action('recipe', food.id)
  const { recipeDetail } = model.view()
  assert.equal(recipeDetail.energy, null)
  assert.equal(recipeDetail.energyNote, recipe.energyNote)
  assert(recipeDetail.sources.some(source => source.url === original.recipeSource))
})

test('多种食物类型任一匹配，再同时应用口味和忌口', () => {
  const model = new Model({ flavors: ['清淡'], excluded: ['虾'] })
  model.action('setTypeMode', 'multi')
  model.action('selectType', '蒸菜')
  model.action('selectType', '粥类')
  const ids = model.pool().map(food => food.id)
  assert.deepEqual(ids, ['小米南瓜粥', '香菇鸡丝粥', '清蒸鲈鱼'])
  model.action('confirmRecommend')
  assert(ids.includes(model.view().resultDish.id))
  model.action('backRecommend')
  assert.deepEqual(model.state.foodTypes, ['蒸菜', '粥类'])
})

test('旧版单选类型迁移后保留，已移除的时段与菜系不再暗中筛选', () => {
  const model = new Model({ group: '饭类', meal: '夜宵', cuisine: '无此菜系' })
  assert.deepEqual(model.state.foodTypes, ['饭类'])
  assert(model.pool().length > 0)
  assert(model.pool().every(food => food.type === '饭类'))
  const cleared = new Model({ group: '饭类', foodTypes: [] })
  assert.deepEqual(cleared.state.foodTypes, [])
})

test('确认吃法只写一次历史，修改这一顿更新原记录', () => {
  const model = new Model({ flavors: ['辣', '酸'] }, undefined, { demoDelivery: true })
  model.openRandomResult('面或粉')
  model.action('save', '酸辣粉')
  model.action('recipe', '酸辣粉')
  assert.equal(model.state.history.length, 0)
  model.action('confirmMeal', '酸辣粉')
  model.action('confirmMeal', '酸辣粉')
  assert.equal(model.view().mealChoice.method, 'cook')
  assert.equal(model.state.history.length, 1)
  const key = model.state.history[0].key
  model.action('backRecipe')
  model.action('editMeal')
  model.action('nearby', '酸辣粉')
  assert.equal(model.view().deliveryDish.id, '酸辣粉')
  assert.equal(model.view().deliveryOpen, true)
  assert.equal(model.view().sheet, '')
  assert.deepEqual(model.view().nearbyShops, [])
  model.action('confirmMeal', '酸辣粉')
  assert.equal(model.view().mealChoice.method, 'delivery')
  assert.equal(model.state.history[0].key, key)
  assert.equal(model.state.history.length, 1)
  model.action('backDelivery')
  model.action('editMeal')
  model.action('cancelMealEdit')
  assert.equal(model.view().mealChoice.method, 'delivery')
  assert.equal(model.state.history[0].key, key)
})

test('换一道有菜谱的菜沿用本次口味、类型和全局忌口', () => {
  const model = modelWithRecipes(recipes.filter(recipe => ['麻婆豆腐', '回锅肉'].includes(recipe.id)),
    { flavors: ['辣'], group: '炒菜', excluded: ['牛肉'] })
  model.openResult('dish', '宫保鸡丁')
  assert(model.view().cookAlternative)
  model.action('drawCookable')
  assert.equal(model.view().resultDish.id, '回锅肉')
  assert.equal(model.state.history.length, 0)
})

test('菜库和清单沿用同一个结果页，忌口冲突时不能确认', () => {
  const model = new Model({ saved: ['番茄蛋花汤', '酸辣粉'], excluded: ['花生'] }, undefined, { demoDelivery: true })
  model.action('nav', '1')
  model.openResult('dish', '番茄蛋花汤')
  model.action('nearby', '番茄蛋花汤')
  assert.equal(model.view().deliveryDish.id, '番茄蛋花汤')
  model.action('backRecommend')
  assert.equal(model.tab, 1)
  model.action('nav', '2')
  model.openResult('saved')
  assert.equal(model.view().resultDish.id, '番茄蛋花汤')
  model.action('backRecommend')
  model.openResult('dish', '酸辣粉')
  assert.equal(model.view().resultDish, null)
  model.action('delivery', '酸辣粉')
  model.action('confirmMeal', '酸辣粉')
  assert.equal(model.state.history.length, 0)
})

test('辣与不辣互斥，都可以清空这一次的口味组合', () => {
  const model = new Model({ excluded: ['花生'] })
  model.action('recommendTaste', '酸')
  model.action('recommendTaste', '辣')
  model.action('confirmRecommend')
  model.action('recommendTaste', '不辣')
  assert.deepEqual(model.state.flavors, ['酸', '不辣'])
  model.action('recommendTaste', 'any')
  assert.deepEqual(model.state.flavors, [])
  assert.deepEqual(model.view().recommendCards.map(card => card.id), recipes
    .filter(recipe => !recipe.restricted.includes('花生')).map(recipe => recipe.id))
  assert.deepEqual(model.state.excluded, ['花生'])
})

test('没有相应完整菜谱时，随机抽仍按多选口味和忌口从菜品库匹配', () => {
  const model = modelWithRecipes([], { excluded: ['芝麻'], foodTypes: ['面或粉'] })
  model.action('recommendTaste', '酸')
  model.action('recommendTaste', '甜')
  model.action('confirmRecommend')
  assert.equal(model.view().recommendCurrent, null)
  assert(model.view().randomPoolCount > 0)
  assert(model.pool('all').every(food => food.tastes.includes('酸甜') && !food.restricted.includes('芝麻')))
  model.action('draw', 'all')
  assert(model.view().result.tastes.includes('酸甜'))
  assert.equal(model.view().recommendOpen, true)
  model.action('backRecommend')
  assert.equal(model.view().result, null)
  assert.deepEqual(model.state.flavors, ['酸', '甜'])
})

test('点菜名后两个入口均使用当前菜，换平台更新门店', () => {
  const model = new Model(undefined, undefined, { demoDelivery: true })
  model.action('recommendTaste', '辣')
  model.action('confirmRecommend')
  model.action('recommendSelect', '回锅肉')
  model.action('recipe', '回锅肉')
  const recipe = model.view().recipeDetail
  assert.equal(recipe.id, '回锅肉')
  assert.equal(model.view().recipeOpen, true)
  assert.equal(model.view().sheet, '')
  assert.equal(recipe.energy, 490)
  assert(recipe.ingredients.some(item => item.name === '去皮五花肉'))
  assert.equal(recipe.steps.length, 4)
  model.action('backRecipe')
  model.action('delivery', '回锅肉')
  assert.equal(model.view().recommendCurrent.id, '回锅肉')
  assert.equal(model.view().deliveryOpen, true)
  assert.equal(model.view().sheet, '')
  assert.equal(model.view().deliveryShops[0].name, '青蒜小馆')
  model.action('platform', 'taobao')
  assert.equal(model.view().deliveryShops[0].name, '麦巷川菜小炒')
  model.action('demoStore', '麦巷川菜小炒')
  assert.match(model.view().deliveryNotice, /淘宝闪购.*麦巷川菜小炒.*回锅肉/)
  model.action('backDelivery')
  model.action('recommendStep', '-1')
  assert.equal(model.view().recommendCurrent.id, '麻婆豆腐')
  assert.equal(model.view().deliveryNotice, '')
})

test('从菜品详情打开外卖，可在同页查看附近并返回该菜详情', () => {
  const model = new Model(undefined, undefined, { demoDelivery: true })
  model.action('nav', '1')
  model.action('detail', '番茄鸡蛋盖饭')
  model.action('delivery', '番茄鸡蛋盖饭')
  assert.equal(model.view().deliveryOpen, true)
  assert.equal(model.view().deliveryBackLabel, '返回菜品详情')
  assert.equal(model.view().deliveryDish.id, '番茄鸡蛋盖饭')
  assert.equal(model.view().deliveryShops.length, 0)
  model.action('platform', 'nearby')
  assert.deepEqual(model.view().nearbyShops, [])
  assert.equal(model.view().canConfirmMeal, false)
  model.action('backDelivery')
  assert.equal(model.view().deliveryOpen, false)
  assert.equal(model.view().detail.id, '番茄鸡蛋盖饭')
  assert.equal(model.state.history.length, 0)
})

test('从菜品详情查看菜谱后返回该菜详情，结果仍停在原菜品', () => {
  const model = new Model({ flavors: ['辣', '酸'] })
  model.openRandomResult('面或粉')
  model.action('resultDetail', '酸辣粉')
  assert.equal(model.view().detail.image, model.view().resultDish.image)
  assert.equal(model.view().detailOpen, true)
  assert.equal(model.view().sheet, '')
  assert.equal(model.view().detailRecipe.servings, 1)
  model.action('recipe', '酸辣粉')
  assert.equal(model.view().recipeDetail.id, '酸辣粉')
  assert.equal(model.view().recipeBackLabel, '返回菜品详情')
  assert.equal(model.view().recipeOpen, true)
  model.action('backRecipe')
  assert.equal(model.view().sheet, '')
  assert.equal(model.view().recipeOpen, false)
  assert.equal(model.view().detailOpen, true)
  model.action('backDetail')
  assert.equal(model.view().resultDish.id, '酸辣粉')
})

test('直达菜谱可阅读，离开后回首页，浏览不记录本次选择', () => {
  const model = new Model()
  model.action('recipe', '麻婆豆腐')
  assert.equal(model.view().recipeDetail.id, '麻婆豆腐')
  assert.equal(model.view().recipeBackLabel, '返回首页')
  assert.equal(model.view().canConfirmMeal, false)
  model.action('confirmMeal', '麻婆豆腐')
  assert.equal(model.state.history.length, 0)
  model.action('backRecipe')
  assert.equal(model.view().recipeOpen, false)
})

test('人数换算同步配料和步骤，增加用量只让受影响的勾选待核对', () => {
  const model = new Model()
  model.action('recipe', '酸辣粉')
  const item = id => model.view().recipeDetail.preparation.items.find(entry => entry.id === id)
  model.action('prepCheck', 'noodles')
  model.action('prepCheck', 'pot')
  assert.equal(item('noodles').status, 'ready')
  model.action('prepServings', '1')
  const detail = model.view().recipeDetail
  assert.equal(detail.preparation.servings, 2)
  assert.equal(item('noodles').amount, 160)
  assert.equal(item('vinegar').amount, 30)
  assert.equal(item('noodles').status, 'review')
  assert.equal(item('pot').status, 'ready')
  assert.match(detail.steps[1].instructions, /600 毫升/)
  assert.match(detail.steps[2].instructions, /没过粉条/)
  model.action('prepFilter')
  assert(!model.view().recipeDetail.preparation.groups.flatMap(group => group.items).some(entry => entry.id === 'pot'))
})

test('鸡蛋液保留克数并显示随人份变化的约数，步骤和清单同步', () => {
  const model = new Model()
  model.action('recipe', '番茄鸡蛋盖饭')
  const recipe = () => model.view().recipeDetail
  const amount = id => recipe().preparation.items.find(item => item.id === id).amountLabel
  assert.equal(amount('egg'), '150 克（约 3 个）')
  assert.equal(amount('tomato'), '360 克（约 3 个）')
  assert(recipe().steps[0].instructions.includes(amount('egg')))
  assert(recipe().steps.some(step => step.instructions.includes(amount('tomato'))))
  model.action('prepCheck', 'egg')
  model.action('prepServings', '-1')
  assert.equal(amount('egg'), '75 克（约 1 个半）')
  assert.equal(amount('tomato'), '180 克（约 1 个半）')
  assert(recipe().steps[0].instructions.includes(amount('egg')))
  assert.equal(recipe().preparation.items.find(item => item.id === 'egg').status, 'ready')
  model.action('prepServings', '1')
  model.action('prepServings', '1')
  assert.equal(amount('egg'), '225 克（约 4 个半）')
  assert.equal(recipe().preparation.items.find(item => item.id === 'egg').status, 'review')
})

test('常见原料按自身份量单位估算，支持生鲜别名与克、千克', () => {
  const base = recipes.find(recipe => recipe.id === '番茄鸡蛋盖饭')
  const inputs = [
    ['圣女果', 51, '克', '51 克（约 3 个）'],
    ['土豆（去皮并切片）', 426, 'g', '426 g（约 2 个）'],
    ['洋葱', 0.22, '千克', '0.22 千克（约 2 个）'],
    ['白萝卜', 169, '克', '169 克（约半根）'],
    ['大蒜', 6, '克', '6 克（约 2 瓣）'],
    ['鲜香菇', 38, '克', '38 克（约 2 朵）'],
    ['芦笋', 48, '克', '48 克（约 3 根）'],
    ['去皮莲藕', 400, '克', '400 克（约 2 节）'],
    ['鸡全翅', 176, '克', '176 克（约 2 只）'],
    ['鸡翅中', 84, '克', '84 克（约 2 只）'],
    ['鸡小腿', 210, '克', '210 克（约 2 只）'],
    ['玉米棒', 390, '克', '390 克（约 2 根）'],
    ['小号圆白菜', 357, '克', '357 克（约半棵）']
  ]
  const ingredients = inputs.map(([name, amount, unit], index) => ({
    id: `test-${index}`, name, amount, unit, group: 'food'
  }))
  const model = modelWithRecipes([{ ...base, ingredients }])
  model.action('recipe', base.id)
  const labels = model.view().recipeDetail.preparation.items.slice(0, inputs.length).map(item => item.amountLabel)
  assert.deepEqual(labels, inputs.map(input => input[3]))
})

test('豆腐、吐司与虾按明确的单件规格估算，保留规格不明、加工品及已标注的用量', () => {
  const base = recipes.find(recipe => recipe.id === '番茄鸡蛋盖饭')
  const inputs = [
    ['豆腐（每块净重 300 克）', 600, '克', '600 克（约 2 块）'],
    ['吐司（每片重 25 g）', 50, '克', '50 克（约 2 片）'],
    ['带壳虾（每只 20 克）', 60, '克', '60 克（约 3 只）'],
    ['虾仁（每只 10～15 克）', 60, '克', '60 克'],
    ['豆腐（每块 300 克至 400 克）', 600, '克', '600 克'],
    ['鲜虾仁', 60, '克', '60 克'],
    ['玉米粒', 100, '克', '100 克'],
    ['干香菇', 15, '克', '15 克'],
    ['番茄罐头', 360, '克', '360 克'],
    ['土豆淀粉', 100, '克', '100 克'],
    ['黄瓜', 0, 'g', '0 g'],
    ['小青柠', 1, '个', '1 个']
  ]
  const ingredients = inputs.map(([name, amount, unit], index) => ({
    id: `test-${index}`, name, amount, unit, group: 'food'
  }))
  const model = modelWithRecipes([{ ...base, ingredients }])
  model.action('recipe', base.id)
  const labels = model.view().recipeDetail.preparation.items.slice(0, inputs.length).map(item => item.amountLabel)
  assert.deepEqual(labels, inputs.map(input => input[3]))
})

test('全蛋约数接受克和 g，保留蛋清、原方提示及已经按个标注的用量', () => {
  const base = recipes.find(recipe => recipe.id === '番茄鸡蛋盖饭')
  const ingredients = [
    { id: 'whole', name: '鸡蛋（去壳计重）', amount: 25, unit: 'g' },
    { id: 'small', name: '去壳鸡蛋', amount: 10, unit: '克' },
    { id: 'white', name: '蛋清', amount: 50, unit: '克' },
    { id: 'counted', name: '鸡蛋', amount: 2, unit: '个' },
    { id: 'hinted', name: '鸡蛋', amount: 100, unit: '克', amountHint: '原方约 2 个' }
  ].map(item => ({ ...item, group: 'food', kcalPer100g: 143 }))
  const model = modelWithRecipes([{ ...base, ingredients }])
  model.action('recipe', base.id)
  const labels = model.view().recipeDetail.preparation.items.slice(0, ingredients.length).map(item => item.amountLabel)
  assert.deepEqual(labels, ['25 g（约半个）', '10 克（不到半个）', '50 克', '2 个', '原方约 2 个'])
})

test('替换和省略同步到做法，替换项仍检查全局忌口', () => {
  const model = new Model()
  model.action('recipe', '酸辣粉')
  model.action('prepCheck', 'vinegar')
  model.action('prepReplace', 'vinegar')
  model.action('prepSkip', 'peanuts')
  const detail = model.view().recipeDetail
  const item = id => detail.preparation.items.find(entry => entry.id === id)
  assert.equal(item('vinegar').name, '米醋')
  assert.equal(item('vinegar').status, 'pending')
  assert.equal(item('peanuts').status, 'skipped')
  assert(detail.steps.some(step => step.instructions.includes('米醋')))
  assert(detail.steps.every(step => !step.instructions.includes('花生')))

  const restricted = new Model({ excluded: ['猪肉'] })
  restricted.action('recipe', '麻婆豆腐')
  restricted.action('prepReplace', 'mince')
  const mince = restricted.view().recipeDetail.preparation.items.find(entry => entry.id === 'mince')
  assert.equal(mince.name, '牛肉末，约 15% 脂肪')
  assert.equal(mince.replacementDisabled, true)
})

test('备料按本次选餐保存，返回和重新载入保留进度，重新选餐从原方开始', () => {
  const model = new Model({ flavors: ['辣', '酸'], foodTypes: ['面或粉'] })
  model.action('confirmRecommend')
  model.action('recipe', '酸辣粉')
  model.action('prepServings', '1')
  model.action('prepCheck', 'noodles')
  model.action('backRecipe')
  model.action('recipe', '酸辣粉')
  assert.equal(model.view().recipeDetail.preparation.readyCount, 1)
  const restored = new Model(JSON.parse(JSON.stringify(model.state)))
  restored.openResult('recommend', '', model.resultDraft())
  restored.action('recipe', '酸辣粉')
  assert.equal(restored.view().recipeDetail.preparation.servings, 2)
  assert.equal(restored.view().recipeDetail.preparation.readyCount, 1)
  restored.action('backRecipe')
  restored.action('backRecommend')
  restored.action('confirmRecommend')
  restored.action('recipe', '酸辣粉')
  assert.equal(restored.view().recipeDetail.preparation.servings, 1)
  assert.equal(restored.view().recipeDetail.preparation.readyCount, 0)
})

test('轮播首尾相接，并复用下一道菜的照片完成过渡', () => {
  const model = new Model()
  model.action('recommendTaste', '辣')
  model.action('confirmRecommend')
  const cards = model.view().recommendCards
  const first = cards.at(0).id
  const last = cards.at(-1).id
  model.action('recommendSelect', last)
  const coming = model.view().recommendPhotos?.find(photo => photo.side === 'right')
  assert.equal(coming?.id, first)
  model.action('recommendStep', '1')
  const view = model.view()
  assert.equal(view.recommendCurrent.id, first)
  assert.equal(view.recommendPhotos.find(photo => photo.side === 'front').key, coming.key)
  assert.equal(view.recommendPhotos.find(photo => photo.side === 'left').id, last)
  model.action('recommendStep', '-1')
  assert.equal(model.view().recommendCurrent.id, last)
})

test('两道菜共用左右备选，只有一道时仅显示主图', () => {
  const model = modelWithRecipes(recipes.filter(recipe => ['麻婆豆腐', '回锅肉'].includes(recipe.id)), { excluded: ['花生'] })
  model.action('recommendTaste', '辣')
  model.action('confirmRecommend')
  model.action('recommendSelect', '麻婆豆腐')
  const view = model.view()
  assert.equal(view.recommendCards.length, 2)
  const sides = view.recommendPhotos?.filter(photo => ['left', 'right'].includes(photo.side))
  assert.deepEqual(sides?.map(photo => photo.id), ['回锅肉', '回锅肉'])
  assert.equal(new Set(sides.map(photo => photo.key)).size, 2)
  model.action('recommendTaste', '麻')
  assert.deepEqual(model.view().recommendPhotos.map(photo => photo.id), ['麻婆豆腐'])
  model.action('recommendStep', '1')
  assert.equal(model.view().recommendCurrent.id, '麻婆豆腐')
})

test('旧档案的花生忌口排除酸辣粉，限制恢复时清单仍可读取', () => {
  const model = new Model({ excluded: ['花生'], saved: ['酸辣粉'], foodTypes: ['面或粉'] })
  model.action('recommendTaste', '辣')
  model.action('confirmRecommend')
  assert(model.view().recommendCards.length > 0)
  assert(model.view().recommendCards.every(card => card.id !== '酸辣粉'))
  model.action('recommendTaste', '酸')
  assert.equal(model.view().recommendCurrent, null)
  assert(model.view().saved[0].blocked)
  model.action('recipe', '酸辣粉')
  assert(model.view().recipeBlocked)
  assert(model.view().recipeDetail.preparation.items.some(item => item.restrictionMatches.includes('花生')))
  model.action('exclude', '花生')
  assert.equal(model.view().recommendCurrent.id, '酸辣粉')
})

test('拉黑的菜只在黑名单展示，解除后恢复清单和历史', () => {
  const id = '番茄鸡蛋盖饭'
  const model = new Model({ saved: [id], history: [{ key: 'meal', id, time: 1, accepted: true }] })
  model.openResult('dish', id)
  model.action('recipe', id)
  model.action('blacklistAdd', id)
  model.action('blacklistAdd', id)
  assert.equal(model.view().recipeDetail.id, id)
  assert(!model.view().canConfirmMeal)
  assert(model.action('confirmMeal', id))
  assert.equal(model.state.history.length, 1)

  const reopened = new Model(JSON.parse(JSON.stringify(model.state)))
  assert.deepEqual(reopened.view().blacklist.map(item => item.id), [id])
  assert(!reopened.pool('all').some(food => food.id === id))
  assert(!reopened.view().library.some(food => food.id === id))
  assert.deepEqual(reopened.view().saved, [])
  assert.deepEqual(reopened.view().history, [])
  assert.deepEqual(reopened.view().activityCounts, { saved: 0, history: 0, blacklist: 1 })
  assert.deepEqual(reopened.state.saved, [id])
  assert.deepEqual(reopened.state.history.map(entry => entry.key), ['meal'])
  assert(!reopened.view().canDrawSaved)
  reopened.action('confirmRecommend')
  assert(!reopened.view().recommendCards.some(card => card.id === id))
  reopened.action('blacklistRemove', id)
  assert.equal(reopened.view().blacklist.length, 0)
  assert.deepEqual(reopened.view().saved.map(food => food.id), [id])
  assert.deepEqual(reopened.view().history.map(entry => entry.key), ['meal'])
  assert.deepEqual(reopened.view().activityCounts, { saved: 1, history: 1, blacklist: 0 })
  assert(reopened.view().canDrawSaved)
})

test('扩充忌口按菜谱食材匹配，标记调料和阻止勾选冲突食材', () => {
  const model = new Model({ likes: ['川菜'], prefer: true })
  assert(!model.view().settings.some(item => item.key === 'like'))
  for (const name of ['蒜', '洋葱', '蟹', '坚果']) {
    assert(model.view().excludeGroups.some(group => group.items.some(item => item.value === name)), name)
  }
  const id = '麻婆豆腐'
  model.action('exclude', '蒜')
  model.action('exclude', '猪肉')
  model.action('exclude', '小麦')
  assert(!model.pool('all').some(food => food.id === id))
  model.action('recipe', id)
  const initial = model.view().recipeDetail
  const garlic = initial.preparation.items.find(item => /蒜/.test(item.name) && item.restrictionMatches.includes('蒜'))
  assert(garlic)
  assert(initial.restrictionMatches.includes('蒜'))
  assert(initial.preparation.items.find(item => item.id === 'mince').replacementDisabled)
  const soy = initial.preparation.items.find(item => item.id === 'soy')
  assert.equal(soy.ingredientReviewLabel, '小麦')
  assert(!soy.restrictionMatches.includes('小麦'))
  model.action('prepCheck', garlic.id)
  assert(!model.view().recipeDetail.preparation.items.find(item => item.id === garlic.id).ready)
})

test('自定义忌口可添加、持久化和移除，沿用筛选与菜谱食材标记', () => {
  const id = '番茄鸡蛋盖饭'
  const model = new Model({ excluded: ['虾'], saved: [id], history: [{ key: 'meal', id, time: 1, accepted: true }] })
  const other = current => current.view().excludeGroups.find(group => group.key === 'other')
  assert.equal(other(model)?.title, '其他')
  assert(model.action('addCustomRestriction', '　'))
  assert(model.action('addCustomRestriction', '菜'.repeat(25)))
  assert(model.action('addCustomRestriction', '虾'))
  assert.deepEqual(model.state.excluded, ['虾'])

  assert.equal(model.action('addCustomRestriction', '　玉米油 '), '')
  assert(model.action('addCustomRestriction', '玉米油'))
  assert.deepEqual(other(model).customItems.map(item => item.value), ['玉米油'])
  assert.equal(model.view().excludedCount, 2)
  const restored = new Model(JSON.parse(JSON.stringify(model.state)))
  assert.deepEqual(other(restored).customItems.map(item => item.value), ['玉米油'])
  assert(!restored.pool('all').some(food => food.id === id))
  assert(!restored.view().library.some(food => food.id === id))
  assert(restored.view().saved[0].blocked && restored.view().history[0].blocked)
  restored.action('confirmRecommend')
  assert(!restored.view().recommendCards.some(card => card.id === id))
  restored.action('recipe', id)
  assert.deepEqual(restored.view().recipeDetail.restrictionMatches, ['玉米油'])
  assert.equal(restored.view().recipeDetail.preparation.items.find(item => item.id === 'oil').restrictionLabel, '玉米油')
  restored.action('prepCheck', 'oil')
  assert(!restored.view().recipeDetail.preparation.items.find(item => item.id === 'oil').ready)

  restored.action('removeCustomRestriction', '玉米油')
  assert.deepEqual(restored.state.excluded, ['虾'])
  assert(!other(restored).customItems.length)
  assert(restored.pool('all').some(food => food.id === id))
  assert(!restored.view().recipeDetail.restrictionMatches.length)
})

test('自定义忌口可分到预设分类和其他，改分类后仍保持生效', () => {
  const model = new Model({ excluded: ['香蕉', '虾'] })
  const groupItems = (current, key) => current.view().excludeGroups.find(group => group.key === key).customItems.map(item => item.value)
  const index = (current, key) => current.view().excludeGroups.findIndex(group => group.key === key)
  assert.deepEqual(groupItems(model, 'other'), ['香蕉'])
  assert.equal(model.view().customRestrictionCategoryIndex, index(model, 'other'))

  model.setCustomRestrictionCategory(index(model, 'pantry'))
  model.action('addCustomRestriction', '玉米油')
  assert.deepEqual(groupItems(model, 'pantry'), ['玉米油'])
  assert.equal(model.view().excludedCount, 3)
  model.setCustomRestrictionCategory(index(model, 'vegetables'), '香蕉')
  model.setCustomRestrictionCategory(index(model, 'meat'), '虾')
  model.setCustomRestrictionCategory(99, '玉米油')
  assert.deepEqual(groupItems(model, 'meat'), [])

  const restored = new Model(JSON.parse(JSON.stringify(model.state)))
  assert.deepEqual(groupItems(restored, 'vegetables'), ['香蕉'])
  assert.deepEqual(groupItems(restored, 'pantry'), ['玉米油'])
  assert(!restored.pool('all').some(food => food.id === '番茄鸡蛋盖饭'))
  restored.setCustomRestrictionCategory(index(restored, 'other'), '玉米油')
  assert.deepEqual(groupItems(restored, 'other'), ['玉米油'])
  assert(!restored.pool('all').some(food => food.id === '番茄鸡蛋盖饭'))
  restored.action('removeCustomRestriction', '香蕉')
  restored.action('addCustomRestriction', '香蕉')
  assert.deepEqual(groupItems(restored, 'other'), ['玉米油', '香蕉'])
})

test('自定义忌口匹配目录中的食材名称，忽略大小写、说明和厨具', () => {
  const id = '番茄鸡蛋盖饭'
  const model = new Model()
  const recipe = recipes.find(item => item.id === id)
  const food = foods.find(item => item.id === id)
  const sample = { ...recipe, ingredients: recipe.ingredients.map(item => item.id === 'oil'
    ? { ...item, name: 'Ｃｈｉｌｉ 油（示例备注）' } : item), tools: recipe.tools.map(item => ({ ...item, name: '示例备注厨具' })) }
  model.setCatalog({ version: 'custom-restrictions', foods: [food], recipes: [sample], uiConfig: {} })
  model.action('addCustomRestriction', '示例备注')
  assert.equal(model.pool('all').length, 1)
  assert.equal(model.action('addCustomRestriction', 'chili'), '')
  assert(model.action('addCustomRestriction', '　ＣＨＩＬＩ '))
  model.action('addCustomRestriction', '猪肉末')
  assert.equal(model.pool('all').length, 0)
  model.action('recipe', id)
  assert.deepEqual(model.view().recipeDetail.restrictionMatches, ['chili'])
  assert.deepEqual(model.view().recipeDetail.preparation.items.filter(item => item.restrictionBlocked).map(item => item.id), ['oil'])
  model.setCatalog({ version: 'custom-restrictions-new', foods: [...foods], recipes, uiConfig: {} })
  model.action('recipe', '麻婆豆腐')
  assert(model.view().recipeDetail.preparation.items.find(item => item.id === 'mince').replacementDisabled)
})

test('菜品库喜欢可取消、持久化，并与搜索、黑名单和想吃清单独立', () => {
  const id = '豆沙包'
  const model = new Model()
  model.action('libraryLike', id)
  model.action('libraryLike', '麻婆豆腐')
  model.action('libraryToggleLikes')
  assert.deepEqual(model.view().library.map(food => food.id).sort(), [id, '麻婆豆腐'].sort())
  assert(model.view().library.every(food => food.liked))
  assert.equal(model.view().saved.length, 0)
  model.query = '豆沙包'
  assert.deepEqual(model.view().library.map(food => food.id), [id])
  const restored = new Model(model.state)
  restored.action('libraryToggleLikes')
  assert(restored.view().library.some(food => food.id === id))
  restored.action('blacklistAdd', id)
  assert(!restored.view().library.some(food => food.id === id))
  restored.action('blacklistRemove', id)
  assert(restored.view().library.some(food => food.id === id))
  restored.action('exclude', '小麦')
  assert(!restored.view().library.some(food => food.id === id))
  restored.action('exclude', '小麦')
  restored.action('libraryLike', id)
  assert(!restored.view().library.some(food => food.id === id))
})
