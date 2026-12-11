import { foods, types, commonTypeCount, foodTypeOptions, subtypeOptions, foodSubtypes, matchesFoodTypes, meals, cuisines, tastes, matchesTastes, Food } from './catalog'
import { flatMap } from './collections'
import { PlatformId, Recipe, platforms, recipes } from './recipes'
import { readPreparation, recipePreparationView, updatePreparation, RecipePreparation } from './preparation'
import { resolveUiConfig } from './ui-copy'
import { isThemeChoice, resolveAppearance, themeOptions } from './themes'
import { customRestrictionMaxLength, ingredientRestrictionTags, isPresetRestriction, isValidCustomRestriction,
  matchingRestrictions, normalizeRestrictionName, restrictionGroups, restrictionIngredientLabel } from './restrictions'
import type { OnlineCatalog } from './online-catalog'

type MealMethod = 'cook' | 'delivery'
type Entry = { key: string, id: string, name?: string, time: number, accepted: boolean, method?: MealMethod }
type BlacklistEntry = { id: string, name: string }
type OpenRecipe = { food: Food, recipe: Recipe, preparationKey: string, preparing: boolean }
type ResultMode = 'recommend' | 'random' | 'dish' | 'saved'
type ResultDraft = { current: string, seen: string[], recommendDish: string, mealKey: string, editing: boolean, recipeOnly: boolean, preparationSession?: string }
const restrictionCategories = [...restrictionGroups, { key: 'other', items: [] }] as const
type RestrictionCategory = (typeof restrictionCategories)[number]['key']
type CustomRestrictionCategory = { name: string, category: RestrictionCategory }
type LibraryBatch = { revision: number, version: string, offset: number, positions: number[], ids: string[] }
const otherRestrictionIndex = restrictionCategories.findIndex(group => group.key === 'other')
const profileAvatars = [
  { id: 'hero', image: '/assets/profile-avatar-hero.jpg', label: 'profileAvatarHero' },
  { id: 'heroine', image: '/assets/profile-avatar-heroine.jpg', label: 'profileAvatarHeroine' }
] as const
const fresh = () => ({
  excluded: [] as string[], saved: [] as string[], likedDishes: [] as string[], history: [] as Entry[], blacklist: [] as BlacklistEntry[],
  customRestrictionCategories: [] as CustomRestrictionCategory[],
  seen: [] as string[], current: '', source: 'all', theme: 'system', libraryLayout: 'list',
  profileAvatar: profileAvatars[0].id as string,
  foodTypes: [] as string[], multiType: false, flavors: [] as string[], preparations: {} as Record<string, RecipePreparation>
})
type State = ReturnType<typeof fresh>
const navIcons = ['house','book-open','bookmark','user-round']
const groupIcons = ['soup','wheat','cup-soda','utensils','cooking-pot','sandwich',
  'utensils','cooking-pot','cooking-pot','wheat','cup-soda','utensils','soup']
const listPageSize = 36
const homeBanners = [
  { id: 'duo', src: '/assets/home-banner-duo.jpg', title: 'homeBannerDuo', alt: 'homeBannerDuoAlt' },
  { id: 'feast', src: '/assets/home-banner-feast.jpg', title: 'homeBannerFeast', alt: 'homeBannerFeastAlt' },
  { id: 'flavors', src: '/assets/home-banner-flavors.jpg', title: 'homeBannerFlavors', alt: 'homeBannerFlavorsAlt' },
  { id: 'prep', src: '/assets/home-banner-prep.jpg', title: 'homeBannerPrep', alt: 'homeBannerPrepAlt' },
  { id: 'saved', src: '/assets/home-banner-saved.jpg', title: 'homeBannerSaved', alt: 'homeBannerSavedAlt' }
] as const
function toggle(list:string[], value:string) { return list.includes(value) ? list.filter(s => s !== value) : [...list,value] }
const byId = <T extends { id: string }>(items: T[]) => new Map(items.map(item => [item.id, item]))
const bundledFoods = byId(foods)
function collectRestrictionData(food: Food, recipe?: Recipe) {
  const ingredients = [...food.parts, ...(recipe?.ingredients.map(item => item.name) ?? [])]
  return {
    tags: [...new Set([...food.restricted, ...(recipe?.restricted ?? []), ...flatMap(ingredients, ingredientRestrictionTags)])],
    labels: [...new Set(ingredients.map(restrictionIngredientLabel))]
  }
}
const bundledRecipes = byId(recipes)
const bundledRestrictions = new Map(foods.map(food => [food.id, collectRestrictionData(food, bundledRecipes.get(food.id))]))
const isFoodType = (value: string) => foodTypeOptions.some(option => option.value === value)
const icon = (name:string, tone='ink') => '/assets/'+name+'-'+tone+'.png'
const cardPositions = ['far-left', 'left', 'front', 'right', 'far-right']
// 两端的备用图片接住移入和移出，首页和结果页共用这组卡位。
const carouselOffsets = [-2, -1, 0, 1, 2]
const wrapIndex = (index: number, length: number) => (index % length + length) % length
const estimateEnergy = (recipe: Recipe) => {
  // 外部配方未提供能量时，用 0 保存缺失值，页面继续显示原方说明。
  if (!recipe.ingredients.some(item => item.kcalPer100g > 0)) return null
  return Math.round(recipe.ingredients.reduce((total, item) =>
    total + item.amount * item.kcalPer100g / 100, 0) / recipe.servings / 10) * 10
}

export class Model {
  state:State = fresh()
  private ui: ReturnType<typeof resolveUiConfig>
  private foods: Map<string, Food> = bundledFoods
  private recipes = bundledRecipes
  private ingredientRestrictions = bundledRestrictions
  private onlineVersion = ''
  private hasPublishedCatalog = false
  private openedRecipe?: OpenRecipe
  private pendingDish = ''
  tab=0
  private homeBannerIndex = 0
  section='清单'
  sheet=''
  customRestrictionDraft = ''
  private customRestrictionCategoryIndex = otherRestrictionIndex
  detail=''
  detailOpen = false
  recipeOpen = false
  recipePageId = ''
  onlyPendingPrep = false
  preparationSession = ''
  deliveryOpen = false
  deliveryDishId = ''
  private libraryQuery = ''
  private libraryLimit = listPageSize
  private activityLimit = listPageSize
  private libraryRevision = 0
  private libraryPageFoods = new Map<string, Food>()
  libraryLikesOnly = false
  private libraryPhotoId = ''
  get query() { return this.libraryQuery }
  set query(value: string) {
    if (value !== this.libraryQuery) this.resetLibraryResults()
    this.libraryQuery = value
  }
  libType=''
  libCuisine=''
  libFlavor=''
  notice=''
  resultMode: '' | ResultMode = ''
  resultOrigin = 0
  mealKey = ''
  editingMeal = false
  recipeOnly = false
  recommendDish = ''
  recommendPosition = 0
  deliveryPlatform: PlatformId | 'nearby' = platforms[0].id
  demoStore = ''
  typesExpanded = false
  constructor(stored?: Partial<State> & { group?: string }, uiOverrides?: unknown,
    private readonly features: { demoDelivery?: boolean, photoUrl?: (image: string) => string } = {}) {
    this.ui = resolveUiConfig(uiOverrides)
    if(stored) {
      const clean=fresh()
      for(const key of Object.keys(clean) as (keyof State)[]) {
        const v=stored[key]
        if(Array.isArray(clean[key]) ? Array.isArray(v) : typeof clean[key]===typeof v) Object.assign(clean,{[key]:v})
      }
      clean.history=clean.history.filter(e => e && typeof e.id === 'string' && e.id &&
        typeof e.key === 'string' && typeof e.time === 'number' && Number.isFinite(e.time))
      clean.blacklist = [...byId(clean.blacklist.filter(entry => entry && typeof entry.id === 'string' && entry.id &&
        typeof entry.name === 'string')).values()]
      clean.likedDishes = [...new Set(clean.likedDishes.filter(id => typeof id === 'string' && id))]
      if (!isThemeChoice(clean.theme)) clean.theme = 'system'
      if (clean.libraryLayout !== 'cards') clean.libraryLayout = 'list'
      if (!profileAvatars.some(avatar => avatar.id === clean.profileAvatar)) clean.profileAvatar = profileAvatars[0].id
      const excludedNames = new Set<string>()
      clean.excluded = flatMap(clean.excluded, value => {
        if (typeof value !== 'string') return []
        const name = normalizeRestrictionName(value)
        const key = name.toLowerCase()
        if (!isValidCustomRestriction(name) || excludedNames.has(key)) return []
        excludedNames.add(key)
        return [name]
      })
      // 旧版本只有忌口名称。没有有效归类记录的自定义项归入「其他」。
      const customCategories = new Map<string, RestrictionCategory>()
      for (const entry of clean.customRestrictionCategories) {
        if (!entry || typeof entry.name !== 'string' || !clean.excluded.includes(entry.name) || isPresetRestriction(entry.name)) continue
        if (restrictionCategories.some(group => group.key === entry.category)) customCategories.set(entry.name, entry.category)
      }
      clean.customRestrictionCategories = [...customCategories].map(([name, category]) => ({ name, category }))
      if (!clean.preparations || Array.isArray(clean.preparations)) clean.preparations = {}
      const selected = Array.isArray(stored.foodTypes) ? stored.foodTypes : [stored.group ?? '']
      clean.foodTypes = [...new Set(selected.filter(isFoodType))]
      if (!clean.multiType) clean.foodTypes = clean.foodTypes.slice(-1)
      this.state=clean
      this.resetRound()
    }
  }
  get copy() { return this.ui.text }
  setUiConfig(overrides: unknown) { this.ui = resolveUiConfig(overrides) }
  get catalogVersion() { return this.onlineVersion }
  get deliveryAvailable() { return this.features.demoDelivery === true }
  deliveryUnavailableMessage(action: string) {
    return !this.deliveryAvailable && (action === 'delivery' || action === 'nearby') ? this.copy.statusDeliveryUnavailable : ''
  }
  get isLibraryPage() { return this.tab === 1 && !this.resultMode && !this.detailOpen && !this.recipeOpen && !this.deliveryOpen }
  get isActivityPage() { return this.tab === 2 && !this.resultMode && !this.detailOpen && !this.recipeOpen && !this.deliveryOpen }
  loadMoreActivity() {
    if (!this.isActivityPage || this.sheet) return false
    this.activityLimit += listPageSize
    return true
  }
  private resetLibraryResults() {
    this.libraryLimit = listPageSize
    this.libraryRevision += 1
  }
  setCatalog(catalog: OnlineCatalog, source: 'published' | 'fallback' = 'published') {
    const hadPublishedCatalog = this.hasPublishedCatalog
    if (source === 'published') this.hasPublishedCatalog = true
    if (catalog.version === this.onlineVersion) return false
    const recommendation = this.currentRecommendation()?.id
    this.foods = byId(catalog.foods)
    this.recipes = byId(catalog.recipes)
    this.ingredientRestrictions = new Map(catalog.foods.map(food => [food.id, collectRestrictionData(food, this.recipes.get(food.id))]))
    this.setUiConfig(catalog.uiConfig)
    this.onlineVersion = catalog.version
    this.libraryPageFoods.clear()
    this.resetLibraryResults()

    const current = this.foods.get(this.state.current)
    if (!current || this.isBlocked(current)) this.state.current = ''
    this.state.seen = this.state.seen.filter(id => this.foods.has(id))
    const pending = this.foods.get(this.pendingDish)
    if (pending) {
      if (!this.isBlocked(pending)) {
        this.state.current = pending.id
        this.state.seen = [pending.id]
      }
      this.pendingDish = ''
    }
    const candidates = this.recommendations()
    this.recommendDish = candidates.find(recipe => recipe.id === recommendation)?.id ?? this.currentRecommendation(candidates)?.id ?? ''
    // 首次联网替换随包或缓存配方。正在备料的联网配方保持可读，重新打开时读取最新版。
    if (this.recipeOpen && (!hadPublishedCatalog || !this.openedRecipe?.preparing)) this.refreshOpenRecipe()
    return true
  }
  get recommendOpen() { return this.resultMode === 'recommend' }
  private restrictionData(food: Food) {
    return this.ingredientRestrictions.get(food.id) ?? collectRestrictionData(food)
  }
  conflict(food: Food) {
    if (!this.state.excluded.length) return []
    const { tags, labels } = this.restrictionData(food)
    return matchingRestrictions(tags, labels, this.state.excluded)
  }
  private isBlacklisted(id: string) { return this.state.blacklist.some(entry => entry.id === id) }
  private isBlocked(food: Food) { return this.isBlacklisted(food.id) || this.conflict(food).length > 0 }
  private matchesMealFilters(food: Food) {
    const { foodTypes, flavors } = this.state
    return matchesFoodTypes(food, foodTypes) && matchesTastes(food.tastes, flavors)
  }
  recommendations() {
    if (!this.recommendOpen) return []
    return [...this.recipes.values()].filter(recipe => {
      const food = this.foods.get(recipe.id)
      return food && this.matchesMealFilters(food) && !this.isBlocked(food)
    })
  }
  currentRecommendation(cards = this.recommendations()) {
    return cards.find(card => card.id === this.recommendDish) ?? cards[Math.floor(cards.length / 2)]
  }
  private confirmedMeal() {
    return this.resultMode && !this.editingMeal
      ? this.state.history.find(entry => entry.key === this.mealKey && entry.method)
      : undefined
  }
  private activeDish() {
    return this.foods.get(this.confirmedMeal()?.id ?? (this.state.current || this.currentRecommendation()?.id || ''))
  }
  private preparationKey(recipeId: string, activeId?: string) {
    // 从结果进菜谱沿用本次选餐，从菜库直达时存为独立备料草稿。
    return this.resultMode && this.preparationSession && activeId === recipeId
      ? 'meal:' + this.preparationSession + ':' + recipeId : 'recipe:' + recipeId
  }
  private pinRecipe() {
    const food = this.foods.get(this.recipePageId)
    const recipe = this.recipes.get(this.recipePageId)
    this.openedRecipe = food && recipe
      ? { food, recipe, preparationKey: this.preparationKey(recipe.id, this.activeDish()?.id), preparing: false }
      : undefined
  }

  private refreshOpenRecipe() {
    const previous = this.openedRecipe
    this.pinRecipe()
    if (previous && this.openedRecipe) {
      this.openedRecipe.preparationKey = previous.preparationKey
      this.openedRecipe.preparing = previous.preparing
    } else if (previous) {
      this.openedRecipe = previous
    }
  }

  private recipeRestrictionMatches() {
    if (!this.openedRecipe) {
      const food = this.foods.get(this.recipePageId)
      return food ? this.conflict(food) : []
    }
    const { food, recipe } = this.openedRecipe
    const live = this.foods.get(food.id)
    // 保留当前配方供备料，同时用打开时与最新版本的忌口标签检查冲突。
    const { tags, labels } = collectRestrictionData(food, recipe)
    const matches = new Set([...matchingRestrictions(tags, labels, this.state.excluded), ...(live ? this.conflict(live) : [])])
    return this.state.excluded.filter(name => matches.has(name))
  }
  private changePreparation(action: string, value: string) {
    if (!this.recipeOpen || !this.openedRecipe) return
    const { recipe, preparationKey } = this.openedRecipe
    const current = readPreparation(recipe, this.state.preparations[preparationKey])
    const next = updatePreparation(recipe, current, this.state.excluded, action, value)
    if (next === current) return
    this.openedRecipe.preparing = true
    this.state.preparations[preparationKey] = next
  }
  recheck(notice = this.copy.statusRestrictionsUpdated) {
    const f=this.foods.get(this.state.current)
    if(this.state.current && (!f || this.isBlocked(f))) {
      this.state.current = ''
      this.state.seen = []
      this.notice = notice
    }
  }
  private updateRestrictions(excluded: string[]) {
    this.state.excluded = excluded
    this.resetLibraryResults()
    this.recheck()
    this.state.seen = this.state.current ? [this.state.current] : []
    this.recommendDish = this.currentRecommendation()?.id ?? ''
  }
  private filterLibrary(foods: Food[], likedDishes = new Set(this.state.likedDishes)) {
    const query = this.query.trim()
    const types = this.libType ? [this.libType] : []
    const typeLabel = (type: string) => this.ui.types[type] ?? type
    return foods.filter(food => !this.isBlocked(food) && (!this.libraryLikesOnly || likedDishes.has(food.id)) &&
      matchesFoodTypes(food, types) && (!this.libCuisine || food.cuisine === this.libCuisine) &&
      (!this.libFlavor || matchesTastes(food.tastes, [this.libFlavor])) &&
      (!query || [food.name, food.name.replace(/番茄/g, '西红柿'), food.type, typeLabel(food.type), food.cuisine,
        ...foodSubtypes(food).map(typeLabel), ...food.parts].join(' ').includes(query)))
  }
  nextLibraryBatch(): LibraryBatch | undefined {
    if (!this.isLibraryPage || this.sheet) return undefined
    const foods = [...this.foods.values()]
    const positionsById = new Map(foods.map((food, index) => [food.id, index]))
    const ids = this.filterLibrary(foods).slice(this.libraryLimit, this.libraryLimit + listPageSize).map(food => food.id)
    if (!ids.length) return undefined
    return { revision: this.libraryRevision, version: this.onlineVersion, offset: this.libraryLimit,
      positions: ids.map(id => positionsById.get(id)!), ids }
  }
  appendLibraryBatch(batch: LibraryBatch, foods: Food[] = []) {
    const current = this.nextLibraryBatch()
    // 请求期间改变筛选、喜欢或目录版本，迟到的数据不能推进新的列表。
    if (!current || current.revision !== batch.revision || current.offset !== batch.offset ||
      current.ids.length !== batch.ids.length || current.ids.some((id, index) => id !== batch.ids[index])) return false
    for (const food of foods) this.libraryPageFoods.set(food.id, food)
    this.libraryLimit += listPageSize
    return true
  }
  private resetCustomRestrictionForm() {
    this.customRestrictionDraft = ''
    this.customRestrictionCategoryIndex = otherRestrictionIndex
  }
  private saveCustomRestrictionCategory(name: string, category: RestrictionCategory) {
    const categories = this.state.customRestrictionCategories.filter(entry => entry.name !== name)
    if (category !== 'other') categories.push({ name, category })
    this.state.customRestrictionCategories = categories
  }
  setCustomRestrictionCategory(index: number, name = '') {
    const group = restrictionCategories[index]
    if (!group) return
    if (!name) this.customRestrictionCategoryIndex = index
    else if (!isPresetRestriction(name) && this.state.excluded.includes(name)) this.saveCustomRestrictionCategory(name, group.key)
  }
  pool(source=this.state.source) {
    return [...this.foods.values()].filter(food => !this.isBlocked(food) && (!this.recipeOnly || this.recipes.has(food.id)) &&
      (source === 'saved' ? this.state.saved.includes(food.id) : this.matchesMealFilters(food)))
  }
  draw(source:string, restart=false) {
    if (this.confirmedMeal()) return this.copy.statusEditMealFirst
    const s=this.state
    if(source!==s.source || restart) s.seen=[]
    s.source=source
    const pool=this.pool()
    const unseen=pool.filter(f=>!s.seen.includes(f.id))
    if(!unseen.length) return pool.length ? this.copy.statusRoundFinished : this.copy.statusNoEligibleDish
    const food = unseen[Math.floor(Math.random() * unseen.length)]
    s.current=food.id;s.seen.push(food.id);this.tab=0;this.sheet='';this.notice=''
    return ''
  }
  resetRound() {Object.assign(this.state,{current:'',source:'all',seen:[]});this.notice='';this.recipeOnly=false;this.pendingDish=''}
  resultDraft(): ResultDraft {
    return {
      current: this.state.current, seen: [...this.state.seen], recommendDish: this.recommendDish,
      mealKey: this.mealKey, editing: this.editingMeal, recipeOnly: this.recipeOnly, preparationSession: this.preparationSession
    }
  }
  openResult(mode: ResultMode, value = '', draft?: ResultDraft, origin = this.tab) {
    this.resetRound()
    this.resultOrigin = origin
    this.tab = 0
    this.sheet = ''
    this.detailOpen = false
    this.recipeOpen = false
    this.openedRecipe = undefined
    this.deliveryOpen = false
    this.resultMode = mode
    this.recommendDish = draft?.recommendDish ?? ''
    this.recommendPosition = 0
    this.mealKey = draft?.mealKey ?? ''
    this.preparationSession = draft?.preparationSession || this.mealKey || (Date.now().toString(36) + '-' + Math.random().toString(36).slice(2))
    this.editingMeal = draft?.editing ?? false
    this.recipeOnly = draft?.recipeOnly ?? false
    this.state.source = mode === 'saved' ? 'saved' : 'all'
    if (mode === 'random') {
      // 兼容改版前的按类型直达结果入口。
      if (value === 'all') this.state.foodTypes = []
      else if (isFoodType(value)) this.state.foodTypes = [value]
    }
    if (draft) {
      // 候选与历史分开，刷新和前进只恢复浏览进度。
      const candidates = this.pool()
      const current = this.foods.get(draft.current)
      if (current && !this.isBlocked(current) && (mode === 'dish' || candidates.includes(current))) {
        this.state.current = current.id
        this.state.seen = draft.seen.filter(id => candidates.some(food => food.id === id))
      }
      return
    }
    if (mode === 'dish') {
      const food = this.foods.get(value)
      if (food && !this.isBlocked(food)) {
        this.state.current = food.id
        this.state.seen = [food.id]
      }
      if (!food && !this.catalogVersion) this.pendingDish = value
    } else if (mode === 'random' || mode === 'saved') {
      this.draw(this.state.source)
    } else if (this.state.foodTypes.length && !this.recommendations().length) {
      // 类型筛选也适用于只有菜品资料、尚未收录完整做法的菜。
      this.draw('all')
    }
  }
  openRandomResult(group = '', draft?: ResultDraft) { this.openResult('random', group, draft) }

  private confirmMeal(dishId: string) {
    if (!this.resultMode || this.confirmedMeal() || (!this.recipeOpen && !this.deliveryOpen)) return ''
    const dish = this.activeDish()
    const selectedId = this.recipeOpen ? this.recipePageId : this.deliveryDishId
    if (!dish || dish.id !== dishId || dish.id !== selectedId || this.isBlocked(dish) ||
        (this.recipeOpen && (!this.recipes.has(dish.id) || !this.openedRecipe || this.recipeRestrictionMatches().length))) {
      return this.copy.statusSelectMealAgain
    }
    const method = this.recipeOpen ? 'cook' : 'delivery'
    const entry = this.state.history.find(item => item.key === this.mealKey)
    if (entry) {
      entry.id = dish.id
      entry.name = dish.name
      entry.method = method
    } else {
      const time = Date.now()
      this.mealKey = time + '-' + Math.random().toString(36).slice(2)
      this.state.history.unshift({ key: this.mealKey, id: dish.id, name: dish.name, time, accepted: true, method })
      this.state.history = this.state.history.slice(0, 200)
    }
    this.editingMeal = false
    this.sheet = ''
    return ''
  }
  private displayPhoto(image: string) {
    return this.features.photoUrl?.(image) ?? image
  }

  homeBannerView() {
    const copy = this.copy
    const homeBannerSlides = carouselOffsets.map(offset => {
      const banner = homeBanners[wrapIndex(this.homeBannerIndex + offset, homeBanners.length)]
      return { id: banner.id, src: this.displayPhoto(banner.src), title: copy[banner.title], alt: copy[banner.alt],
        active: offset === 0, position: cardPositions[offset + 2] }
    })
    return {
      homeBannerSlides, homeBannerPrev: homeBannerSlides[1].title, homeBannerNext: homeBannerSlides[3].title
    }
  }

  action(a:string,v=''):string {
    const s=this.state
    switch(a) {
      case 'nav': this.tab=Number(v);this.sheet='';this.resetCustomRestrictionForm();break
      case 'homeBannerStep':
        if (v === '-1' || v === '1') this.homeBannerIndex = wrapIndex(this.homeBannerIndex + Number(v), homeBanners.length)
        break
      case 'confirmRecommend':
        if (this.resultMode !== 'recommend') this.openResult('recommend')
        break
      case 'homeFromResult': case 'backRecommend':
        if (this.resultMode) {
          this.tab = a === 'homeFromResult' ? 0 : this.resultOrigin
          this.resetRound()
          this.sheet = ''
          this.resultMode = ''
          this.mealKey = ''
          this.editingMeal = false
        }
        break
      case 'recommendSelect': case 'recommendStep': {
        if (s.current || this.confirmedMeal()) break
        const cards = this.recommendations()
        if (cards.length < 2) break
        const current = cards.findIndex(card => card.id === this.currentRecommendation(cards)?.id)
        let step = v === '-1' ? -1 : 1
        if (a === 'recommendSelect') {
          const target = cards.findIndex(card => card.id === v)
          if (target < 0) break
          const forward = wrapIndex(target - current, cards.length)
          step = forward > cards.length / 2 ? forward - cards.length : forward
        }
        this.recommendPosition += step
        this.recommendDish = cards[wrapIndex(current + step, cards.length)].id
        break
      }
      case 'recipe':
        this.recipeOpen = true
        this.recipePageId = v
        this.pinRecipe()
        this.onlyPendingPrep = false
        this.sheet = ''
        break
      case 'backRecipe':
        this.recipeOpen = false
        this.recipePageId = ''
        this.openedRecipe = undefined
        break
      case 'prepServings': case 'prepCheck': case 'prepReplace': case 'prepSkip':
        this.changePreparation(a, v)
        break
      case 'prepFilter':
        if (this.recipeOpen) this.onlyPendingPrep = !this.onlyPendingPrep
        break
      case 'delivery': case 'nearby':
        if (!this.deliveryAvailable) return this.copy.statusDeliveryUnavailable
        this.deliveryOpen = true
        this.deliveryDishId = v
        this.deliveryPlatform = a === 'nearby' ? 'nearby' : platforms[0].id
        this.demoStore = ''
        this.sheet = ''
        break
      case 'backDelivery':
        this.deliveryOpen = false
        this.deliveryDishId = ''
        this.demoStore = ''
        break
      case 'platform': {
        const platform = v === 'nearby' ? v : platforms.find(entry => entry.id === v)?.id
        if (this.deliveryOpen && platform) {
          this.deliveryPlatform = platform
          this.demoStore = ''
        }
        break
      }
      case 'demoStore':
        if (this.deliveryOpen && this.deliveryPlatform !== 'nearby') {
          const shops = this.recipes.get(this.deliveryDishId)?.shops[this.deliveryPlatform] ?? []
          if (shops.some(shop => shop.name === v)) this.demoStore = v
        }
        break
      case 'confirmMeal': return this.confirmMeal(v)
      case 'editMeal': {
        const chosen = this.foods.get(this.confirmedMeal()?.id ?? '')
        if (chosen) {
          // 每次编辑从已确认的菜重新开始，取消过的候选不影响下一次编辑。
          const inCarousel = this.recommendations().some(recipe => recipe.id === chosen.id)
          this.recommendDish = inCarousel ? chosen.id : ''
          s.current = inCarousel || this.isBlocked(chosen) ? '' : chosen.id
          s.seen = s.current ? [s.current] : []
          this.recipeOnly = false
          this.editingMeal = true
        }
        break
      }
      case 'cancelMealEdit': this.editingMeal = false; break
      case 'drawCookable':
        if (this.confirmedMeal()) return this.copy.statusEditMealFirst
        if (!this.pool().some(food => this.recipes.has(food.id))) return this.copy.statusNoCookableDish
        this.recipeOnly = true
        return this.draw(s.source, true)
      case 'sheet': this.sheet=v;this.resetCustomRestrictionForm();break
      case 'close': this.sheet = ''; this.libraryPhotoId = ''; this.resetCustomRestrictionForm(); break
      case 'draw': return this.draw(v || 'all', this.tab === 2 && this.state.source === 'saved' && this.pool('saved').every(f => s.seen.includes(f.id)))
      case 'again': return this.draw(s.source,true)
      case 'homePool': this.resetRound();break
      case 'selectType':
        if (v !== 'any' && !isFoodType(v)) break
        s.foodTypes = v === 'any' ? [] : s.multiType ? toggle(s.foodTypes, v) : toggle(s.foodTypes, v).slice(-1)
        this.resetRound()
        break
      case 'setTypeMode':
        s.multiType = v === 'multi'
        if (!s.multiType && s.foodTypes.length > 1) {
          s.foodTypes = s.foodTypes.slice(-1)
          this.resetRound()
        }
        break
      case 'toggleTypes': this.typesExpanded = !this.typesExpanded; break
      case 'recommendTaste': {
        if (v !== 'any' && !tastes.includes(v)) break
        const opposite = v === '辣' ? '不辣' : v === '不辣' ? '辣' : ''
        s.flavors = v === 'any' ? [] : toggle(s.flavors, v).filter(taste => taste !== opposite)
        if (this.recommendOpen) this.recommendDish = this.currentRecommendation()?.id ?? ''
        this.resetRound()
        break
      }
      case 'exclude':
        if (isPresetRestriction(v)) this.updateRestrictions(toggle(s.excluded, v))
        break
      case 'addCustomRestriction': {
        const name = normalizeRestrictionName(v || this.customRestrictionDraft)
        if (!isValidCustomRestriction(name)) return this.copy.customRestrictionInvalid
        if (isPresetRestriction(name)) return this.copy.customRestrictionPreset
        const key = name.toLowerCase()
        if (s.excluded.some(item => item.toLowerCase() === key)) return this.copy.customRestrictionDuplicate
        this.customRestrictionDraft = ''
        this.saveCustomRestrictionCategory(name, restrictionCategories[this.customRestrictionCategoryIndex].key)
        this.updateRestrictions([...s.excluded, name])
        break
      }
      case 'removeCustomRestriction':
        if (!isPresetRestriction(v) && s.excluded.includes(v)) {
          this.saveCustomRestrictionCategory(v, 'other')
          this.updateRestrictions(s.excluded.filter(name => name !== v))
        }
        break
      case 'theme':
        if (isThemeChoice(v)) s.theme = v
        break
      case 'libraryLayout': case 'libraryToggleLayout': {
        const layout = a === 'libraryToggleLayout' ? (s.libraryLayout === 'cards' ? 'list' : 'cards') : v
        if ((layout === 'list' || layout === 'cards') && s.libraryLayout !== layout) {
          s.libraryLayout = layout
          this.libraryRevision += 1
        }
        break
      }
      case 'selectProfileAvatar':
        if (profileAvatars.some(avatar => avatar.id === v)) {
          s.profileAvatar = v
          this.sheet = ''
        }
        break
      case 'section':
        if (this.section !== v) this.activityLimit = listPageSize
        this.section = v
        break
      case 'libType': case 'libCuisine': case 'libFlavor':
        this[a]=this[a]===v?'':v
        this.resetLibraryResults()
        break
      case 'moreLibrary':
        this.libraryLimit += listPageSize
        break
      case 'libraryLike':
        if (this.foods.has(v)) s.likedDishes = toggle(s.likedDishes, v)
        break
      case 'libraryToggleLikes':
        this.libraryLikesOnly = !this.libraryLikesOnly
        this.resetLibraryResults()
        break
      case 'previewLibraryPhoto': {
        const food = this.foods.get(v)
        if (!food || (!this.isActivityPage && (!this.isLibraryPage || this.isBlocked(food)))) break
        this.libraryPhotoId = v
        this.sheet = 'libraryPhoto'
        break
      }
      case 'resultDetail': case 'detail':
        this.detail = v
        this.detailOpen = true
        this.sheet = ''
        break
      case 'backDetail':
        this.detailOpen = false
        this.sheet = ''
        break
      case 'deleteEntry': s.history=s.history.filter(e=>e.key!==v);break
      case 'blacklistAdd': {
        const food = this.foods.get(v) ?? (this.openedRecipe?.food.id === v ? this.openedRecipe.food : undefined)
        if (!food || this.isBlacklisted(v)) break
        s.blacklist = [...s.blacklist, { id: v, name: food.name || v }]
        this.recheck(this.copy.statusBlacklisted)
        return this.copy.statusBlacklisted
      }
      case 'blacklistRemove':
        if (!this.isBlacklisted(v)) break
        s.blacklist = s.blacklist.filter(entry => entry.id !== v)
        return this.copy.statusBlacklistRemoved
      case 'clearAll': this.state=fresh();this.sheet='';this.detail='';this.detailOpen=false;this.recipeOpen=false;this.openedRecipe=undefined;this.pendingDish='';this.deliveryOpen=false;this.notice='';this.libraryQuery='';this.resetLibraryResults();this.libraryLikesOnly=false;this.libType='';this.libCuisine='';this.libFlavor='';this.resultMode='';this.recommendDish='';this.typesExpanded=false;return this.copy.statusDeviceDataErased
      case 'save': {
        const f=this.foods.get(v)
        if(!f) break
        const removing=s.saved.includes(v)
        if (!removing && this.isBlocked(f)) return this.isBlacklisted(v) ? this.copy.blacklistedDish : this.copy.currentRestrictionConflict
        s.saved=toggle(s.saved,v)
        if (removing && s.source === 'saved' && s.current === v) {
          s.current = ''
          s.seen = s.seen.filter(id => id !== v)
        }
        return removing?this.copy.statusRemovedFromList:this.copy.statusAddedToList
      }
    }
    return ''
  }
  view(systemDark=false) {
    const s = this.state
    const appearance = resolveAppearance(s.theme, systemDark)
    const copy = this.copy
    const categoryTitles = { vegetables: copy.restrictionsVegetables, meat: copy.restrictionsMeat, seafood: copy.restrictionsSeafood,
      pantry: copy.restrictionsPantry, other: copy.restrictionsOther }
    const restrictionCategoryOptions = restrictionCategories.map(({ key }) => ({ title: categoryTitles[key] }))
    const assignedCategories = new Map(s.customRestrictionCategories.map(({ name, category }) => [name, category]))
    const customRestrictions = s.excluded.filter(name => !isPresetRestriction(name))
    const likedDishes = new Set(s.likedDishes)
    const blacklistedDishes = new Set(s.blacklist.map(entry => entry.id))
    const names = [copy.navHome, copy.navLibrary, copy.navHistory, copy.navProfile]
    const mealLabels = { cook: copy.cook, delivery: copy.orderDelivery }
    const platformLabels = { meituan: copy.platformMeituan, taobao: copy.platformTaobao, douyin: copy.platformDouyin }
    const deliveryTabs = [{ id: 'nearby', label: copy.nearby }, ...platforms.map(({id}) => ({id, label: platformLabels[id]}))]
    const sheetTitles: Record<string, string> = {
      libFilters: copy.sheetFilters, exclude: copy.sheetExclude,
      avatars: copy.avatarMenu, profileAvatar: copy.profileAvatarTitle,
      about: copy.sheetAbout, confirm: copy.sheetErase, wechatProfile: copy.wechatProfileTitle
    }
    const typeLabel = (type: string) => this.ui.types[type] ?? type
    const tasteLabel = (taste: string) => this.ui.tastes[taste] ?? taste
    const allFoods = [...this.foods.values()]
    const availableTypes = new Set(flatMap(allFoods, food => [food.type, ...foodSubtypes(food)]))
    const visibleTypes = types.filter(type => availableTypes.has(type) ||
      s.foodTypes.includes(type) || this.libType === type)
    const commonTypes = types.slice(0, commonTypeCount).filter(type => visibleTypes.includes(type))
    const availableCuisines = new Set(allFoods.map(food => food.cuisine))
    const availableTastes = tastes.filter(taste => allFoods.some(food => matchesTastes(food.tastes, [taste])))
    const typeSections = (selected: string[]) => flatMap(visibleTypes, value => {
      const items = subtypeOptions.filter(option => types[option.group] === value &&
        (availableTypes.has(option.value) || selected.includes(option.value)))
        .map(({ value: subtype }) => ({ value: subtype, label: typeLabel(subtype), on: selected.includes(subtype) }))
      return items.length ? [{ value, label: typeLabel(value), items }] : []
    })
    const foodView=(f:Food)=>{
      const conflict = this.conflict(f), saved = s.saved.includes(f.id), blacklisted = blacklistedDishes.has(f.id)
      const blocked = blacklisted || conflict.length > 0
      const recipe = this.recipes.get(f.id)
      return {...f,image:this.displayPhoto(f.image),name:f.name || f.id,typeLabel:typeLabel(f.type),icon:icon(groupIcons[f.group]),tags:[typeLabel(f.type),f.cuisine,...f.tastes.map(tasteLabel)].join(' · '),
        hasRecipe: Boolean(recipe), photoCredit: recipe?.photoCredit ?? copy.photoIllustration,
        description: f.description, mealsLabel: meals.filter(meal => f.meals.includes(meal)).join(' · '), tasteLabel: f.tastes.map(tasteLabel).join(' · '),
        partsLabel: f.parts.join('、'), blocked, blacklisted, liked: likedDishes.has(f.id),
        warning: [blacklisted ? copy.blacklistedDish : '', conflict.length ? copy.currentRestrictionConflict + ' · ' + conflict.join('、') : ''].filter(Boolean).join(' · '),
        cannotSave: blocked && !saved, saved, saveLabel: saved ? copy.removeFromList : copy.addToList}
    }
    function options(items:string[], selected:string|string[]) {
      return items.map(value=>({value,on:Array.isArray(selected)?selected.includes(value):selected===value}))
    }
    const pool=this.pool(), remain=pool.filter(f=>!s.seen.includes(f.id)).length
    const result=this.foods.get(s.current), detail=this.detailOpen ? this.foods.get(this.detail) : undefined
    const detailRecipe = detail ? this.recipes.get(detail.id) : undefined
    const libraryTypes = this.libType ? [this.libType] : []
    const library = this.filterLibrary(allFoods, likedDishes)
    const settings=[
      ['exclude','shield-check',copy.sheetExclude,s.excluded.length+' '+copy.itemsUnit],
      ['avatars','user-round',copy.avatarMenu,''],['about','info',copy.about,copy.version]
    ].map(([key,img,title,summary])=>({key,img:icon(img),title,summary}))
    const filters = [s.foodTypes.map(typeLabel).join('、'), s.flavors.map(tasteLabel).join(' · ')].filter(Boolean)
    const chosenMeal = this.confirmedMeal()
    const recommendations = result || chosenMeal ? [] : this.recommendations()
    const recommended = this.currentRecommendation(recommendations)
    const activeFood = this.activeDish()
    const activeCard = recommendations.findIndex(card => card.id === recommended?.id)
    const hasNeighbors = recommendations.length > 1
    const photoOffsets = hasNeighbors ? carouselOffsets : [0]
    const recommendPhotos = recommended ? photoOffsets.map(offset => {
      const card = recommendations[wrapIndex(activeCard + offset, recommendations.length)]
      return {
        key: (this.recommendPosition + offset) + ':' + card.id,
        id: card.id,
        name: this.foods.get(card.id)?.name || card.id,
        image: this.displayPhoto(card.image),
        side: cardPositions[offset + 2],
        active: offset === 0
      }
    }) : activeFood ? [{ key: activeFood.id, id: activeFood.id, name: activeFood.name || activeFood.id,
      image: this.displayPhoto(activeFood.image), side: 'front', active: true }] : []
    const restrictionMatches = this.recipeOpen ? this.recipeRestrictionMatches() : []
    const recipeBlacklisted = this.recipeOpen && this.isBlacklisted(this.recipePageId)
    const recipeBlocked = recipeBlacklisted || restrictionMatches.length > 0
    const openedRecipe = this.recipeOpen ? this.openedRecipe : undefined
    const activeRecipe = openedRecipe?.recipe
    const activeEnergy = activeRecipe ? estimateEnergy(activeRecipe) : null
    const preparation = activeRecipe ? recipePreparationView(activeRecipe,
      readPreparation(activeRecipe, s.preparations[openedRecipe.preparationKey]),
      s.excluded, this.onlyPendingPrep, copy) : undefined
    const recipeDetail = activeRecipe && preparation ? {
      ...activeRecipe,
      image: this.displayPhoto(activeRecipe.image),
      name: openedRecipe.food.name || activeRecipe.id,
      blacklisted: recipeBlacklisted,
      restrictionMatches,
      restrictionLabel: restrictionMatches.join('、'),
      servings: preparation.servings,
      ingredients: preparation.items.filter(item => item.group !== 'tools' && !item.skipped),
      steps: preparation.steps,
      preparation,
      energy: activeEnergy,
      sources: [
        { label: copy.recipeSource, url: activeRecipe.recipeSource },
        { label: copy.photoSource, url: activeRecipe.photoSource },
        { label: copy.photoLicense, url: activeRecipe.photoLicense },
        { label: copy.labelSource, url: activeRecipe.nutritionSource },
        ...activeRecipe.preparationSources
      ].filter(source => source.url)
    } : null
    const deliveryFood = this.deliveryOpen ? this.foods.get(this.deliveryDishId) : undefined
    const deliveryBlocked = deliveryFood ? this.isBlocked(deliveryFood) : false
    const deliveryWarning = deliveryFood && this.isBlacklisted(deliveryFood.id) ? copy.blacklistedDish : copy.dishConflict
    const deliveryDish = deliveryBlocked ? undefined : deliveryFood
    const deliveryName = deliveryDish ? deliveryDish.name || deliveryDish.id : ''
    const showNearby = Boolean(deliveryDish) && this.deliveryPlatform === 'nearby'
    const deliveryShops = deliveryDish && this.deliveryPlatform !== 'nearby' ? this.recipes.get(deliveryDish.id)?.shops[this.deliveryPlatform] ?? [] : []
    const deliveryLabel = deliveryTabs.find(platform => platform.id === this.deliveryPlatform)?.label
    const mealDish = this.recipeOpen ? recipeDetail : deliveryDish
    const canConfirmMeal = Boolean(this.resultMode && !chosenMeal && activeFood && activeFood.id === mealDish?.id &&
      !this.isBlocked(activeFood) && (!this.recipeOpen || (!recipeBlocked && this.recipes.has(activeFood.id))))
    const photo = this.sheet === 'libraryPhoto' ? this.foods.get(this.libraryPhotoId) : undefined
    const libraryPhoto = photo ? { name: photo.name || photo.id, image: this.displayPhoto(photo.image) } : null
    const sheetTitle = libraryPhoto?.name ?? sheetTitles[this.sheet] ?? ''
    const profileAvatar = profileAvatars.find(avatar => avatar.id === s.profileAvatar) ?? profileAvatars[0]
    const childBackLabel = this.detailOpen ? copy.backDetail : this.resultMode ? copy.backResult : copy.backHome
    // 先隐藏拉黑记录再计数和分页，移出黑名单后恢复原有记录与顺序。
    const savedFoods = flatMap(s.saved, id => {
      const food = this.foods.get(id)
      return food && !blacklistedDishes.has(id) ? [food] : []
    })
    const historyEntries = s.history.filter(entry => !blacklistedDishes.has(entry.id))
    const activityList = this.section === '历史' ? 'history' : this.section === '黑名单' ? 'blacklist' : 'saved'
    const activityCounts = { saved: savedFoods.length, history: historyEntries.length, blacklist: s.blacklist.length }
    const missingIcon = icon('book-open')
    return {copy,tab:this.tab,section:this.section,sheet:this.sheet,query:this.query,...appearance,
      ...this.homeBannerView(),
      sheetTitle, libraryPhoto, canConfirmMeal, editingMeal: this.editingMeal, deliveryAvailable: this.deliveryAvailable,
      profileAvatarImage: profileAvatar.image,
      profileAvatarOptions: this.sheet === 'profileAvatar' ? profileAvatars.map(avatar => ({
        id: avatar.id, image: avatar.image, label: copy[avatar.label], on: avatar.id === profileAvatar.id
      })) : [],
      randomPoolCount: this.pool('all').length,
      resultMode: this.resultMode,
      resultBackLabel: this.resultOrigin === 1 ? copy.backLibrary : this.resultOrigin === 2 ? copy.backHistory : copy.backChoices,
      resultDish: activeFood ? foodView(activeFood) : null,
      mealChoice: chosenMeal?.method ? { method: chosenMeal.method, label: mealLabels[chosenMeal.method] } : null,
      cookAlternative: Boolean(activeFood && !this.recipes.has(activeFood.id) && pool.some(food => this.recipes.has(food.id))),
      detailOpen: this.detailOpen,
      detailBackLabel: this.resultMode ? copy.backResult : this.tab === 1 ? copy.backLibrary : this.tab === 2 ? copy.backHistory : copy.backHome,
      detailRecipe: detailRecipe ? { time: detailRecipe.time, servings: detailRecipe.servings, energy: estimateEnergy(detailRecipe) } : null,
      detailRestrictions: detail ? [...new Set([...this.restrictionData(detail).tags, ...this.conflict(detail)])].join('、') : '',
      randomEmpty: Boolean(this.resultMode && !this.recommendOpen && !activeFood),
      mealFiltersLabel: filters.join(' · ') || copy.unlimited,
      recommendOpen: this.recommendOpen,
      recommendEmpty: this.recommendOpen && !activeFood,
      recommendTastes: [
        ...tastes.filter(value => availableTastes.includes(value) || s.flavors.includes(value))
          .map(value => ({ value, label: tasteLabel(value), on: s.flavors.includes(value) })),
        { value: 'any', label: copy.tasteAny, on: !s.flavors.length }
      ],
      recommendCards: recommendations.map((card, index) => ({ id: card.id, active: index === activeCard })),
      recommendPhotos,
      recommendPrev: hasNeighbors ? recommendPhotos[1].name : '',
      recommendNext: hasNeighbors ? recommendPhotos[3].name : '',
      recommendCurrent: recommended ? {
        id: recommended.id, description: recommended.description, image: this.displayPhoto(recommended.image),
        saved: s.saved.includes(recommended.id)
      } : null,
      recipeDetail, recipeOpen: this.recipeOpen, recipeBlocked,
      recipeBackLabel: childBackLabel,
      deliveryOpen: this.deliveryOpen, deliveryBlocked, deliveryWarning, deliveryBackLabel: childBackLabel,
      deliveryPlatforms: deliveryTabs.map(platform => ({ ...platform, on: platform.id === this.deliveryPlatform })),
      deliveryLabel, deliveryShops, deliveryDish: deliveryDish ? { id: deliveryDish.id, name: deliveryName, image: this.displayPhoto(deliveryDish.image) } : null,
      showNearby,
      deliveryNotice: deliveryShops.some(shop => shop.name === this.demoStore)
        ? [copy.deliverySimulated, deliveryLabel, this.demoStore, deliveryName].join(' · ') : '',
      nearbyShops: showNearby ? deliveryDish?.nearbyShops ?? [] : [],
      nav:names.map((name,i)=>({name,id:i,img:icon(navIcons[i]),active:this.tab===i})),
      groupOptions: (this.typesExpanded ? visibleTypes : commonTypes).map(value => ({
        value, label: typeLabel(value), img: icon(groupIcons[types.indexOf(value)]), on: s.foodTypes.includes(value)
      })),
      typeSections: this.typesExpanded ? typeSections(s.foodTypes) : [],
      typesExpanded: this.typesExpanded, multiType: s.multiType, allTypes: !s.foodTypes.length,
      collapsedTypeCount: this.typesExpanded ? 0 : s.foodTypes.filter(value => !commonTypes.includes(value)).length,
      themeOptions:themeOptions(s.theme, systemDark, copy),settings,
      libTypes:options(visibleTypes,this.libType).map(option => ({ ...option, label: typeLabel(option.value) })),
      libTypeSections: this.sheet === 'libFilters' ? typeSections(libraryTypes) : [],
      libCuisines:options(cuisines.filter(cuisine => availableCuisines.has(cuisine) || cuisine === this.libCuisine),this.libCuisine),
      libFlavors:options(tastes.filter(taste => availableTastes.includes(taste) || taste === this.libFlavor),this.libFlavor)
        .map(option => ({ ...option, label: tasteLabel(option.value) })),
      excludeGroups: restrictionCategories.map(({ key, items }, categoryIndex) => ({
        key,
        title: categoryTitles[key],
        items: options([...items], s.excluded),
        customItems: customRestrictions.filter(name => (assignedCategories.get(name) ?? 'other') === key)
          .map(value => ({ value, categoryIndex }))
      })),
      restrictionCategoryOptions, customRestrictionCategoryIndex: this.customRestrictionCategoryIndex,
      customRestrictionCategoryTitle: restrictionCategoryOptions[this.customRestrictionCategoryIndex].title,
      customRestrictionDraft: this.customRestrictionDraft, customRestrictionMaxLength,
      excludedCount:s.excluded.length,poolCount:pool.length,remaining:remain,
      result:result?foodView(result):null,detail:detail?foodView(detail):null,
      notice:this.notice,
      libraryFilterCount: [this.libType, this.libCuisine, this.libFlavor].filter(Boolean).length,
      library: library.slice(0, this.libraryLimit).map(food => foodView(this.libraryPageFoods.get(food.id) ?? food)), libraryCount: library.length,
      libraryLikesOnly: this.libraryLikesOnly, libraryLayout: s.libraryLayout,
      libraryPage: this.isLibraryPage,
      libraryRevision: this.libraryRevision,
      libraryMore: library.length > this.libraryLimit, total:this.foods.size,sourceSaved:s.source==='saved',
      activityPage: this.isActivityPage, activityList, activityCounts,
      activityMore: activityCounts[activityList] > this.activityLimit,
      blacklist: s.blacklist.slice(0, this.activityLimit).map(entry => {
        const food = this.foods.get(entry.id)
        return food ? { ...foodView(food), key: entry.id, available: true }
          : { ...entry, key: entry.id, available: false, image: missingIcon, icon: missingIcon, tags: copy.detailMissing }
      }),
      saved: savedFoods.slice(0, this.activityLimit).map(food => ({ ...foodView(food), key: food.id })),
      canDrawSaved:this.pool('saved').length>0,
      history:historyEntries.slice(0, this.activityLimit).map(e=>{
        const date=new Date(e.time), food=this.foods.get(e.id)
        const unavailable = { id: e.id, name: e.name || bundledFoods.get(e.id)?.name || e.id,
          image: missingIcon, icon: missingIcon, blocked: true, warning: copy.detailMissing }
        return {...(food ? foodView(food) : unavailable),available:Boolean(food),key:e.key,
        status: e.method ? mealLabels[e.method] : e.accepted ? copy.historyChosen : copy.historyDrawn,
        when:(date.getMonth()+1)+'月'+date.getDate()+'日 '+('0'+date.getHours()).slice(-2)+':'+('0'+date.getMinutes()).slice(-2)}})
    }
  }
}
