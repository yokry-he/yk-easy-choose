import { extraTypes, types, type Food } from './catalog'
import { platforms, recipes as starterRecipes, type Recipe } from './recipes'

type JsonObject = Record<string, unknown>

export type OnlineCatalog = {
  schemaVersion: 1
  version: string
  foods: Food[]
  recipes: Recipe[]
  uiConfig: JsonObject
}

const object = (value: unknown): value is JsonObject =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const nonempty = (value: unknown): value is string => typeof value === 'string' && Boolean(value.trim())
const textFields = (value: JsonObject, keys: string[]) => keys.every(key => typeof value[key] === 'string')
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(nonempty)
const nonnegative = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0

// 微信与浏览器共用地址规则。只接受明确的 HTTPS 主机和路径，禁止认证信息、反斜线及控制字符。
export function catalogHttpsOrigin(url: unknown) {
  if (typeof url !== 'string' || /[\s\u0000-\u001f\u007f<>"'\\]/.test(url)) return undefined
  const match = /^https:\/\/([a-z0-9]+(?:[.-][a-z0-9]+)*)(?::([0-9]{1,5}))?(?=[/?#]|$)/i.exec(url)
  if (!match) return undefined
  const port = match[2] ? Number(match[2]) : 443
  if (port < 1 || port > 65535) return undefined
  return 'https://' + match[1].toLowerCase() + (port === 443 ? '' : ':' + port)
}

function isImage(value: unknown, origin: string | undefined) {
  return typeof value === 'string' && (/^\/assets\/[a-z0-9_-]+\.(?:png|jpe?g)$/i.test(value) ||
    (origin !== undefined && catalogHttpsOrigin(value) === origin))
}

const legacyStarterPhotos = new Map([
  ['酸辣粉', 'suanlafen.jpg'],
  ['麻婆豆腐', 'mapo-tofu.jpg'],
  ['回锅肉', 'twice-cooked-pork.jpg']
])

function replacementStarterPhoto({ id, image }: { id: string; image: string }) {
  const oldFile = legacyStarterPhotos.get(id)
  if (!oldFile) return undefined
  // 仅替换首发快照和缓存中的旧图，后台上传或发布的新图按原地址显示。
  const path = image.replace(/^https:\/\/[^/]+/i, '')
  if (![`/assets/${oldFile}`, `/static/assets/${oldFile}`, `/prod/static/assets/${oldFile}`].includes(path)) {
    return undefined
  }
  return starterRecipes.find(recipe => recipe.id === id)
}

function normalizeFood(food: Food): Food {
  const replacement = replacementStarterPhoto(food)
  // 在线记录缺少子类时按未设置处理，只有随包目录使用旧的本地分类映射。
  return replacement || food.subtypes === undefined
    ? { ...food, image: replacement?.image ?? food.image, subtypes: food.subtypes ?? [] }
    : food
}

function isFood(value: unknown, origin: string | undefined): value is Food {
  return object(value) && nonempty(value.id) && nonempty(value.name) && nonempty(value.cuisine) &&
    nonempty(value.description) && typeof value.group === 'number' && Number.isInteger(value.group) &&
    typeof value.type === 'string' && types[value.group] === value.type &&
    strings(value.tastes) && strings(value.parts) && strings(value.meals) && strings(value.restricted) &&
    (value.subtypes === undefined || (strings(value.subtypes) &&
      value.subtypes.every(subtype => extraTypes.some(type => type.value === subtype)))) &&
    (value.nearbyShops === undefined || (Array.isArray(value.nearbyShops) &&
      value.nearbyShops.every(shop => object(shop) && nonempty(shop.name) && nonempty(shop.distance)))) &&
    isImage(value.image, origin)
}

function isPreparationItem(value: unknown, tool: boolean) {
  if (!object(value) || !nonempty(value.id) || !/^[a-z-]+$/.test(value.id) ||
      !nonempty(value.name) || !nonnegative(value.amount) || typeof value.unit !== 'string') return false
  if (tool ? value.group !== 'tools' : (!nonnegative(value.kcalPer100g) ||
      (value.group !== 'food' && value.group !== 'seasoning'))) return false
  if ((value.optional !== undefined && typeof value.optional !== 'boolean') ||
      (value.scale !== undefined && value.scale !== 'fixed' && value.scale !== 'per-serving') ||
      (value.stepName !== undefined && !nonempty(value.stepName)) ||
      (value.amountHint !== undefined && !nonempty(value.amountHint))) return false
  const replacement = value.replacement
  return replacement === undefined || (object(replacement) && nonempty(replacement.name) &&
    typeof replacement.hint === 'string' && (replacement.restricted === undefined || strings(replacement.restricted)))
}

function isRecipe(value: unknown, origin: string | undefined): value is Recipe {
  if (!object(value) || !nonempty(value.id) || !isImage(value.image, origin) ||
      typeof value.servings !== 'number' || !Number.isInteger(value.servings) || value.servings < 1 || value.servings > 8 ||
      !textFields(value, ['description', 'time', 'energyNote', 'caution', 'tip', 'photoCredit',
        'photoSource', 'photoLicense', 'recipeSource', 'nutritionSource']) ||
      !strings(value.tones) || !strings(value.restricted)) return false
  if (!Array.isArray(value.ingredients) || !value.ingredients.length ||
      !value.ingredients.every(item => isPreparationItem(item, false)) || !Array.isArray(value.tools) ||
      !value.tools.every(item => isPreparationItem(item, true))) return false

  const items = [...value.ingredients, ...value.tools]
  const itemIds = new Set(items.map(item => item.id))
  if (itemIds.size !== items.length) return false
  // 占位符与本机备料渲染共用同一种语法。拒绝指向不存在项目的步骤。
  const instructions = (input: unknown) => nonempty(input) &&
    (input.match(/\{[a-z-]+(?::(?:name|amount))?\}/g) ?? [])
      .every(token => itemIds.has(token.slice(1, -1).split(':')[0]))
  if (!Array.isArray(value.steps) || !value.steps.length || !value.steps.every(step =>
    object(step) && nonempty(step.title) && instructions(step.instructions) && (step.optionalInstructions === undefined ||
      (Array.isArray(step.optionalInstructions) && step.optionalInstructions.every(line =>
        object(line) && itemIds.has(line.item) && instructions(line.text)))))) return false

  const shops = value.shops
  return Array.isArray(value.preparationSources) && value.preparationSources.every(source =>
    object(source) && nonempty(source.label) && nonempty(source.url)) && object(shops) &&
    platforms.every(({ id }) => {
      const stores = shops[id]
      return Array.isArray(stores) && stores.every(shop => object(shop) && nonempty(shop.name) &&
        nonnegative(shop.price) && nonnegative(shop.minutes))
    })
}

export function parseOnlineCatalog(value: unknown, endpoint: string): OnlineCatalog | undefined {
  if (!object(value) || value.schemaVersion !== 1 || !nonempty(value.version)) return undefined
  const { foods, recipes, uiConfig } = value
  const origin = catalogHttpsOrigin(endpoint)
  if (!Array.isArray(foods) || !foods.length || !foods.every(food => isFood(food, origin)) ||
      !Array.isArray(recipes) || !recipes.every(recipe => isRecipe(recipe, origin)) ||
      !object(uiConfig) || ['text', 'tastes', 'types'].some(key => uiConfig[key] !== undefined && !object(uiConfig[key]))) return undefined
  const ids = new Set(foods.map(food => food.id))
  if (ids.size !== foods.length || new Set(recipes.map(recipe => recipe.id)).size !== recipes.length ||
      recipes.some(recipe => !ids.has(recipe.id))) return undefined
  return { schemaVersion: 1, version: value.version, foods: foods.map(normalizeFood),
    recipes: recipes.map(recipe => {
      const replacement = replacementStarterPhoto(recipe)
      if (!replacement) return recipe
      const { image, photoCredit, photoSource, photoLicense } = replacement
      return { ...recipe, image, photoCredit, photoSource, photoLicense }
    }), uiConfig }
}

export function libraryPageUrl(endpoint: string, version: string, positions: number[]) {
  // 随包目录和离线预览使用自己的版本号，不向公开接口请求其位置。
  return endpoint && /^[a-f0-9]{64}$/.test(version)
    ? endpoint.replace(/\/$/, '') + '/page/?version=' + version + '&positions=' + positions.join(',') : ''
}

export function parseLibraryPage(value: unknown, endpoint: string, version: string, ids: string[]): Food[] | undefined {
  if (!object(value) || value.schemaVersion !== 1 || value.version !== version || !Array.isArray(value.foods) ||
      value.foods.length !== ids.length) return undefined
  const origin = catalogHttpsOrigin(endpoint)
  if (!value.foods.every((food, index) => isFood(food, origin) && food.id === ids[index])) return undefined
  return value.foods.map(normalizeFood)
}
