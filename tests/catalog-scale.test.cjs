const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { resolve, join, basename } = require('node:path')
const { pathToFileURL } = require('node:url')
const { test } = require('node:test')

const root = resolve(__dirname, '..')
const exportCatalog = (...options) => JSON.parse(execFileSync('python3', [
  join(root, 'scripts/export-mysql-seed.py'), '--json', ...options
], { maxBuffer: 20 * 1024 * 1024 }))

test('全量种子包含至少 500 道不重名的完整菜谱，每道菜保留出处及本地配图', () => {
  const catalog = exportCatalog()
  const { foods, recipes } = catalog
  assert(foods.filter(food => food.type !== '饮品').length >= 500, '非饮品的完整菜谱数量不足 500')
  assert.equal(recipes.length, foods.length)
  assert.equal(new Set(foods.map(food => food.id)).size, foods.length)
  const key = name => name.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{Z}\s]/gu, '')
  assert.equal(new Set(foods.map(food => key(food.name))).size, foods.length)
  assert.deepEqual(new Set(recipes.map(recipe => recipe.id)), new Set(foods.map(food => food.id)))

  const starterIds = new Set(exportCatalog('--starter').foods.map(food => food.id))
  const recipesById = new Map(recipes.map(recipe => [recipe.id, recipe]))
  for (const food of foods) {
    const recipe = recipesById.get(food.id)
    assert(food.description.trim(), food.id)
    assert(recipe.ingredients.length && recipe.tools.length && recipe.steps.length, recipe.id)
    assert.match(recipe.recipeSource, /^https?:\/\//, recipe.id)
    assert.match(food.image, /^\/assets\/[a-z0-9-]+\.(?:jpg|png)$/, food.id)
    assert.equal(recipe.image, food.image, food.id)
    const filename = basename(food.image)
    assert(['miniprogram/assets', 'data/app-media/assets', 'data/catalog/assets'].some(dir => existsSync(join(root, dir, filename))), food.id)
    if (starterIds.has(food.id)) continue
    assert.equal(recipe.source?.url, recipe.recipeSource, food.id)
    for (const field of ['name', 'license', 'licenseUrl', 'adaptation']) {
      assert(recipe.source[field]?.trim(), food.id + ' 缺少来源字段 ' + field)
    }
  }
})

test('每道菜使用一张自己的成品示意图，预览和菜谱指向同一张图片', () => {
  const { foods, recipes } = exportCatalog()
  const recipesById = new Map(recipes.map(recipe => [recipe.id, recipe]))
  const paths = new Map()
  const content = new Map()
  for (const food of foods) {
    const recipe = recipesById.get(food.id)
    assert.equal(recipe.image, food.image, food.name)
    assert.doesNotMatch(recipe.photoCredit, /分类示意|分类参考|暂缺配图/, food.name)
    assert(!paths.has(food.image), food.name + ' 与 ' + paths.get(food.image) + ' 共用图片 ' + food.image)
    paths.set(food.image, food.name)
    const filename = basename(food.image)
    const directory = ['miniprogram/assets', 'data/app-media/assets', 'data/catalog/assets'].find(dir => existsSync(join(root, dir, filename)))
    assert(directory, food.name + ' 的本地图片缺失')
    const hash = createHash('sha256').update(readFileSync(join(root, directory, filename))).digest('hex')
    assert(!content.has(hash), food.name + ' 与 ' + content.get(hash) + ' 图片内容相同')
    content.set(hash, food.name)
  }
})

test('小程序随包种子保留原始 61 道菜，浏览器预览内嵌全量目录', () => {
  const starter = exportCatalog('--starter')
  assert.equal(starter.foods.length, 61)
  const markup = readFileSync(join(root, 'preview/index.html'), 'utf8')
  const embedded = markup.match(/^const embeddedCatalog=(.+);$/m)
  assert(embedded, '预览缺少全量菜谱数据')
  const preview = JSON.parse(embedded[1])
  assert(preview.foods.length >= 500)
  assert.equal(preview.foods.length, preview.recipes.length)
  const fingerprint = ({ foods, recipes }) =>
    createHash('sha256').update(JSON.stringify({ foods, recipes })).digest('hex')
  assert.equal(fingerprint(preview), fingerprint(exportCatalog()), '预览需要用当前全量目录重新生成')
})

test('完整发布快照通过小程序校验，逐道均可打开备料和做法', () => {
  const full = exportCatalog()
  const compiled = mkdtempSync(join(tmpdir(), 'easy-choose-full-model-'))
  try {
    execFileSync('tsc', [
      join(root, 'miniprogram/core/model.ts'), '--module', 'commonjs',
      '--target', 'es2019', '--strict', '--outDir', compiled
    ])
    const { parseOnlineCatalog } = require(join(compiled, 'online-catalog.js'))
    const { Model } = require(join(compiled, 'model.js'))
    const catalog = parseOnlineCatalog({ ...full, version: 'full-test' }, 'https://catalog.example.test/api/v1/catalog/')
    assert(catalog, '客户端拒绝全量目录')
    const model = new Model()
    model.setCatalog(catalog)
    for (const recipe of catalog.recipes) {
      model.action('recipe', recipe.id)
      const { recipeDetail } = model.view()
      assert.equal(recipeDetail?.id, recipe.id)
      assert(recipeDetail.preparation.groups.length && recipeDetail.steps.length, recipe.id)
      assert(recipeDetail.sources.some(source => source.url === recipe.recipeSource), recipe.id)
    }
  } finally {
    rmSync(compiled, { recursive: true, force: true })
  }
})

test('苹果泥燕麦粥按家用一碗配量，少许盐可省略，煮粥步骤带时间', () => {
  const recipe = exportCatalog().recipes.find(item => item.id === '苹果泥燕麦粥')
  assert(recipe)
  assert.equal(recipe.servings, 1)
  const items = Object.fromEntries(recipe.ingredients.map(item => [item.id, item]))
  assert.deepEqual([items['ingredient-a'].amount, items['ingredient-a'].unit], [40, '克'])
  assert.deepEqual([items['ingredient-b'].amount, items['ingredient-b'].unit], [120, '毫升'])
  assert.deepEqual([items['ingredient-c'].amount, items['ingredient-c'].unit], [120, '毫升'])
  assert.equal(items['ingredient-d'].group, 'seasoning')
  assert.equal(items['ingredient-d'].optional, true)
  assert.match(items['ingredient-d'].amountHint, /少许/)
  assert.match(items['ingredient-e'].amountHint, /适量/)
  assert.match(recipe.steps[0].instructions, /\{ingredient-a\}.*\{ingredient-b\}.*\{ingredient-c\}/)
  assert.match(recipe.steps[1].instructions, /以桂格传统燕麦片为例.*中火煮约 5 分钟/)
  assert(recipe.steps[0].optionalInstructions.some(step => step.item === 'ingredient-d'))
  assert(recipe.preparationSources.some(source => source.url.includes('quakeroats.com')))
})

test('全量菜谱把生抽和老抽归入调料，把油麦菜归入食材', () => {
  const { recipes } = exportCatalog()
  const soySauces = recipes.flatMap(recipe => recipe.ingredients
    .filter(item => /^(?:生抽|老抽)(?:酱油)?$/.test(item.name))
    .map(item => [recipe.id, item]))
  assert(soySauces.length > 60)
  for (const [id, item] of soySauces) assert.equal(item.group, 'seasoning', `${id} / ${item.name}`)
  const lettuce = recipes.flatMap(recipe => recipe.ingredients).filter(item => item.name === '油麦菜')
  assert(lettuce.length)
  assert(lettuce.every(item => item.group === 'food'))
})

test('来源复核保留有效备料标识，修正公式串项、煎鱼用油和蒸烧卖计时', () => {
  const recipes = new Map(exportCatalog().recipes.map(recipe => [recipe.id, recipe]))
  const rabbit = recipes.get('冷吃兔')
  assert.match(rabbit.ingredients.find(item => item.id === 'ingredient-a').amountHint, /实际购买量/)
  assert.match(rabbit.ingredients.find(item => item.id === 'ingredient-j').amountHint, /每 1500 克兔肉/)
  assert(rabbit.ingredients.every(item => !/[=*]/.test(item.name)))
  const fish = recipes.get('红烧鱼')
  assert.match(fish.ingredients.find(item => item.id === 'ingredient-b').amountHint, /30～50 毫升/)
  const steam = recipes.get('鲜肉烧卖').steps[13].instructions
  assert.match(steam, /上汽.*8–10 分钟.*冷冻.*12–15 分钟/)
})

test('浏览器断网时能搜索首批以外的菜并打开做法和出处', () => {
  const preview = readFileSync(join(root, 'preview/index.html'), 'utf8')
  const scratch = mkdtempSync(join(tmpdir(), 'easy-choose-full-catalog-'))
  try {
    const file = join(scratch, 'catalog.html')
    const check = async () => {
      const result = document.createElement('pre')
      result.id = 'catalog-test-result'
      document.body.append(result)
      try {
        if (model.view().total < 500) throw new Error('预览未加载全量目录')
        const dish = embeddedCatalog.foods.find(food => food.id === '苹果泥燕麦粥')
        document.querySelector('[data-action="nav"][data-value="1"]').click()
        if (document.querySelectorAll('.library-results .food-row').length !== 36) throw new Error('菜库首批数量错误')
        const scroll = document.querySelector('.library-scroll')
        const scrolled = new Promise(resolve => scroll.addEventListener('scroll', resolve, { once: true }))
        scroll.scrollTop = scroll.scrollHeight
        await scrolled
        if (document.querySelectorAll('.library-results .food-row').length !== 72) throw new Error('滚动没有恰好追加一批菜品')
        const input = document.querySelector('.search')
        input.value = dish.name
        input.dispatchEvent(new Event('input', { bubbles: true }))
        const open = [...document.querySelectorAll('[data-action="detail"]')].find(button => button.dataset.value === dish.id)
        if (!open) throw new Error('搜索未覆盖全量目录')
        open.click()
        document.querySelector('[data-action="recipe"]').click()
        if (document.querySelector('.dish-detail-photo')?.getAttribute('src') !== images[dish.image]) {
          throw new Error('离线菜谱没有加载这道菜的配图')
        }
        if (!document.querySelector('.recipe-step') || !document.querySelector('[data-action="copySource"]')) {
          throw new Error('详情缺少菜谱或出处')
        }
        const amount = id => document.querySelector(`[data-action="prepCheck"][data-value="${id}"] .recipe-amount`)?.textContent.trim()
        const salt = document.querySelector('[data-action="prepSkip"][data-value="ingredient-d"]')
        if (amount('ingredient-a') !== '40 克' || amount('ingredient-b') !== '120 毫升' || !salt) {
          throw new Error('单人燕麦粥的单位、份量或可选盐显示错误')
        }
        document.querySelector('[data-action="prepServings"][data-value="1"]').click()
        if (amount('ingredient-a') !== '80 克' || amount('ingredient-b') !== '240 毫升') {
          throw new Error('双人燕麦粥用量没有更新')
        }
        const steps = document.querySelectorAll('.recipe-step')
        if (!steps[0].textContent.includes('80 克') || !steps[1].textContent.includes('5 分钟')) {
          throw new Error('燕麦粥做法未同步用量和计时')
        }
        result.textContent = '通过'
      } catch (error) {
        result.textContent = error.message
      } finally {
        // 去掉已执行的内联脚本，避免 Chrome 把整个菜库作为测试输出打印。
        for (const script of [...document.scripts]) script.remove()
      }
    }
    writeFileSync(file, preview.replace('</body></html>', '<script>(' + check + ')();</script></body></html>'))
    const chrome = process.env.CHROME_BIN || (process.platform === 'darwin'
      ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
      : 'chromium')
    const markup = execFileSync(chrome, [
      '--headless', '--disable-background-networking', '--no-first-run',
      '--user-data-dir=' + join(scratch, 'chrome'), '--virtual-time-budget=3000', '--dump-dom', pathToFileURL(file).href
    ], { encoding: 'utf8', timeout: 25000, maxBuffer: 5 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
    assert.equal(markup.match(/<pre id="catalog-test-result">([^<]+)<\/pre>/)?.[1], '通过')
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
})
