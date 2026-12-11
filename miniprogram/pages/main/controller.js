const { getChoiceModel, refreshCatalog, requestLibraryPage } = require('../../native-catalog')
const { CHOICE_STORAGE_KEY } = require('../../choice-storage')
const { applyNativeAppearance } = require('../../native-appearance')
const { accountUrl } = require('../../runtime-config')
const { createWechatAccount } = require('../../wechat-account')

const HOME_URL = '/pages/main/index'
const RECOMMEND_URL = '/pages/recommend/index'
const DETAIL_URL = '/pages/dish/index'
const RECIPE_URL = '/pages/recipe/index'
const DELIVERY_URL = '/pages/delivery/index'
const AVATAR_URL = '/subpackages/avatars/index'
const resultActions = { confirmRecommend: 'recommend', openRandomResult: 'random', openDishResult: 'dish', openSavedResult: 'saved' }

function saveModel(model) {
  try {
    wx.setStorageSync(CHOICE_STORAGE_KEY, model.state)
    return true
  } catch {
    wx.showToast({ title: model.copy.storageFailed, icon: 'none' })
    return false
  }
}

function routeValue(value) {
  try { return decodeURIComponent(value || '') } catch { return '' }
}

function createPage(page = 'main') {
  const recommendPage = page === 'result'
  const dishPage = page === 'dish'
  const recipePage = page === 'recipe'
  const deliveryPage = page === 'delivery'
  return {
    onLoad(options = {}) {
      this.model = getChoiceModel()
      if (page === 'main' && accountUrl) this.wechatAccount = createWechatAccount(wx, accountUrl)
      if (recommendPage) {
        const mode = Object.values(resultActions).includes(options.mode) ? options.mode : 'recommend'
        this.model.openResult(mode, routeValue(options.value || options.group))
        saveModel(this.model)
      }
      if (dishPage) this.model.action('detail', routeValue(options.id))
      if (recipePage) this.model.action('recipe', routeValue(options.id))
      if (deliveryPage) this.model.action(options.view === 'nearby' ? 'nearby' : 'delivery', routeValue(options.id))
    },

    onShow() {
      if (!recipePage && this.model.recipeOpen) this.model.action('backRecipe')
      if (!deliveryPage && this.model.deliveryOpen) this.model.action('backDelivery')
      if (!dishPage && !recipePage && !deliveryPage && this.model.detailOpen) this.model.action('backDetail')
      if (page === 'main' && this.model.resultMode) {
        this.model.action('backRecommend')
        saveModel(this.model)
      }
      this.appliedTheme = ''
      this.systemDark = wx.getSystemInfoSync().theme === 'dark'
      this.onTheme = ({ theme }) => {
        this.systemDark = theme === 'dark'
        this.renderView()
      }
      if (wx.onThemeChange) wx.onThemeChange(this.onTheme)
      this.renderView()
      this.checkWechatAccount()
      refreshCatalog()
    },

    onCatalogUpdated(model) {
      if (this.model === model) this.renderView()
    },

    onHide() {
      this.pendingLibraryPage = null
      this.cancelCarouselSwipe()
      if (this.onTheme && wx.offThemeChange) wx.offThemeChange(this.onTheme)
      this.onTheme = null
    },

    onUnload() { this.onHide() },

    stepHomeBanner(value) {
      this.model.action('homeBannerStep', value)
      // 切换横幅时只更新轮播字段，避免重复计算整张菜库视图。
      this.setData(this.model.homeBannerView())
    },

    loadMoreLibrary() {
      if (page !== 'main' || this.pendingLibraryPage || !this.data?.libraryMore) return
      const batch = this.model.nextLibraryBatch()
      if (!batch) return
      this.pendingLibraryPage = batch
      this.setData({ libraryLoading: true })
      requestLibraryPage(batch, foods => {
        if (this.pendingLibraryPage !== batch) return
        this.pendingLibraryPage = null
        if (!this.model.appendLibraryBatch(batch, foods)) {
          this.setData({ libraryLoading: false })
          return
        }
        const { library, libraryMore } = this.model.view(this.systemDark)
        const shown = this.data.library.length
        const updates = { libraryMore, libraryLoading: false }
        // 只传输新增行，保留已显示的图片和滚动位置。
        for (let index = shown; index < library.length; index += 1) updates[`library[${index}]`] = library[index]
        this.setData(updates)
      })
    },

    loadMoreActivity() {
      if (page !== 'main' || !this.data?.activityMore || !this.model.loadMoreActivity()) return
      const next = this.model.view(this.systemDark)
      const list = next.activityList
      const updates = { activityMore: next.activityMore }
      for (let index = this.data[list].length; index < next[list].length; index += 1) {
        updates[`${list}[${index}]`] = next[list][index]
      }
      this.setData(updates)
    },

    libraryImageError(event) {
      const { list, index, id, source } = event.currentTarget.dataset
      if (list !== 'library' && list !== this.data?.activityList) return
      const item = this.data?.[list]?.[index]
      // 目录刷新、筛选或删除记录后，忽略属于旧行或旧图的失败事件。
      if (!item || item.id !== id || item.image !== source || item.image === item.icon) return
      this.setData({ [`${list}[${index}].image`]: item.icon })
    },

    coverImageError({ currentTarget }) {
      const { cover, index, source } = currentTarget.dataset
      if (cover === 'homeBannerSlides' || cover === 'recommendPhotos') {
        const field = cover === 'homeBannerSlides' ? 'src' : 'image'
        const fallback = cover === 'homeBannerSlides' ? '/assets/home-banner-duo.jpg' : '/assets/book-open-ink.png'
        if (source !== fallback && this.data[cover]?.[index]?.[field] === source) {
          this.setData({ [`${cover}[${index}].${field}`]: fallback })
        }
      } else if (['recipeDetail', 'detail', 'deliveryDish', 'libraryPhoto'].includes(cover)) {
        const fallback = '/assets/book-open-ink.png'
        if (source !== fallback && this.data[cover]?.image === source) this.setData({ [`${cover}.image`]: fallback })
      }
    },

    checkWechatAccount() {
      if (this.model.tab === 3 && this.wechatAccount?.signedIn) return this.updateWechatAccount('refresh')
    },

    chooseWechatAvatar({ detail }) {
      if (this.model.sheet !== 'wechatProfile' || this.wechatAccountPending || !detail?.avatarUrl) return
      this.wechatAvatarDraft = detail.avatarUrl
      this.setData({ accountAvatarDraft: this.wechatAvatarDraft })
    },

    submitWechatProfile({ detail }) {
      if (this.model.sheet !== 'wechatProfile') return
      const nickname = String(detail?.value?.nickname ?? '').trim()
      if (!nickname || Array.from(nickname).length > 32) {
        wx.showToast({ title: this.model.copy.wechatNicknameInvalid, icon: 'none' })
        return
      }
      return this.updateWechatAccount('saveProfile', { nickname, avatarPath: this.wechatAvatarDraft })
    },

    async updateWechatAccount(operation, value) {
      const account = this.wechatAccount
      if (!account || this.wechatAccountPending) return
      this.wechatAccountPending = true
      this.renderView()
      try {
        const needsProfile = await account[operation](value)
        if (operation === 'signIn' && needsProfile && this.model.tab === 3) {
          this.wechatAvatarDraft = ''
          this.model.action('sheet', 'wechatProfile')
        }
        if (operation === 'saveProfile') {
          this.wechatAvatarDraft = ''
          if (this.model.sheet === 'wechatProfile') this.model.action('close', '')
        }
      } catch (reason) {
        if (operation !== 'refresh') {
          const { copy } = this.model
          const messages = {
            privacy: copy.wechatPrivacyRequired, unavailable: copy.wechatLoginUnavailable,
            expired: copy.wechatLoginExpired, rate: copy.wechatLoginRateLimited,
            invalid_nickname: copy.wechatNicknameInvalid, invalid_avatar: copy.wechatAvatarInvalid,
            session: copy.wechatSessionExpired
          }
          const fallback = operation === 'signOut' ? copy.wechatLogoutFailed
            : operation === 'saveProfile' ? copy.wechatProfileFailed : copy.wechatLoginFailed
          const title = messages[reason?.message] || fallback
          if (reason?.message === 'session' && this.model.sheet === 'wechatProfile') this.model.action('close', '')
          wx.showToast({ title, icon: 'none' })
        }
      } finally {
        this.wechatAccountPending = false
        this.renderView()
      }
    },

    renderView() {
      const data = this.model.view(this.systemDark)
      data.accountAvailable = Boolean(this.wechatAccount)
      data.accountPending = Boolean(this.wechatAccountPending)
      data.accountSignedIn = Boolean(this.wechatAccount?.signedIn)
      const profile = this.wechatAccount?.profile
      data.accountNickname = profile?.nickname || ''
      data.accountAvatar = profile?.avatar || ''
      data.accountAvatarDraft = this.wechatAvatarDraft || ''
      // 旧的外卖分享路径保留返回入口，并显示未开放提示。
      if (deliveryPage && !data.deliveryAvailable) data.deliveryOpen = true
      if (!data.libraryPage || this.pendingLibraryPage?.revision !== data.libraryRevision) this.pendingLibraryPage = null
      this.setData({ ...data, libraryLoading: Boolean(this.pendingLibraryPage),
        libraryScrollAnchor: data.libraryRevision % 2 ? 'library-start-b' : 'library-start-a' })
      const { copy } = data
      const title = { main: data.nav[data.tab]?.name ?? copy.brand, result: copy.resultTitle, dish: copy.nativeDishTitle,
        recipe: copy.nativeRecipeTitle, delivery: copy.nativeDeliveryTitle }[page]
      if (this.navigationTitle !== title) {
        this.navigationTitle = title
        wx.setNavigationBarTitle({ title })
      }
      if (this.appliedTheme !== data.themeClass) {
        this.appliedTheme = data.themeClass
        applyNativeAppearance(wx, data)
      }
    },

    handle(event) {
      const { action, value } = event.currentTarget.dataset
      if (action === 'sheet' && value === 'wechatProfile') {
        if (!this.wechatAccount?.signedIn) return
        this.wechatAvatarDraft = ''
      }
      if (action === 'wechatLogin' || action === 'wechatLogout') {
        return this.updateWechatAccount(action === 'wechatLogin' ? 'signIn' : 'signOut')
      }
      const unavailable = this.model.deliveryUnavailableMessage(action)
      if (unavailable) {
        wx.showToast({ title: unavailable, icon: 'none' })
        return
      }
      if (action === 'homeBannerStep') {
        if (!this.swipedCarousel) this.stepHomeBanner(value)
        this.swipedCarousel = false
        return
      }
      if (action === 'resultDetail' && this.swipedCarousel) {
        this.swipedCarousel = false
        return
      }
      const mode = resultActions[action]
      const enteringDetail = action === 'detail' || action === 'resultDetail'
      const enteringRecipe = action === 'recipe'
      const enteringDelivery = action === 'delivery' || action === 'nearby'
      const enteringAvatars = page === 'main' && action === 'sheet' && value === 'avatars'
      if (mode || enteringDetail || enteringRecipe || enteringDelivery || enteringAvatars) {
        if (this.navigating || recipePage || deliveryPage || (enteringDetail && dishPage) || (mode && this.model.resultMode)) return
        this.navigating = true
        wx.hideToast()
        const encoded = encodeURIComponent(value || '')
        const url = enteringAvatars ? AVATAR_URL
          : enteringDelivery ? DELIVERY_URL + '?id=' + encoded + (action === 'nearby' ? '&view=nearby' : '')
          : enteringRecipe ? RECIPE_URL + '?id=' + encoded
          : enteringDetail ? DETAIL_URL + '?id=' + encoded : RECOMMEND_URL + '?mode=' + mode + '&value=' + encoded
        // 从菜库详情开始选餐时，结果页返回菜库栏目。
        wx[dishPage && mode ? 'redirectTo' : 'navigateTo']({
          url,
          fail: () => wx.showToast({ title: this.model.copy.openFailed, icon: 'none' }),
          complete: () => { this.navigating = false }
        })
        return
      }
      if ((action === 'backDetail' && dishPage) || (action === 'backRecipe' && recipePage) || (action === 'backDelivery' && deliveryPage)) {
        wx.navigateBack({ fail: () => wx.redirectTo({ url: HOME_URL }) })
        return
      }
      if (action === 'backRecommend' || action === 'homeFromResult') {
        if (recommendPage) {
          if (action === 'homeFromResult') this.model.resultOrigin = 0
          wx.navigateBack({ fail: () => wx.redirectTo({ url: HOME_URL }) })
        }
        return
      }
      if (action === 'copy' || action === 'copySource' || action === 'copyContact') {
        wx.setClipboardData({ data: value })
        return
      }
      const { tab, sheet } = this.model
      const confirmingMeal = (recipePage || deliveryPage) && action === 'confirmMeal' && this.data?.canConfirmMeal
      const message = this.model.action(action, String(value ?? ''))
      if (action === 'clearAll') this.wechatAccount?.clear()
      if (confirmingMeal && !message) {
        saveModel(this.model)
        // 确认吃法回到选定结果，页面的返回按钮只退回上一级。
        wx.navigateBack({ delta: this.model.detailOpen ? 2 : 1, fail: () => wx.redirectTo({ url: HOME_URL }) })
        return
      }
      if (tab !== this.model.tab || sheet !== this.model.sheet) wx.hideToast()
      this.renderView()
      if (tab !== this.model.tab) this.checkWechatAccount()
      if (!saveModel(this.model)) return
      if (message) wx.showToast({ title: message, icon: 'none' })
      if (['nav', 'draw', 'again', 'drawCookable', 'confirmMeal', 'libraryToggleLikes'].includes(action)) wx.pageScrollTo({ scrollTop: 0, duration: 0 })
    },

    startCarouselSwipe(event) {
      this.swipedCarousel = false
      this.carouselForHome = event.currentTarget?.dataset?.carousel === 'home'
      this.carouselHomeEdge = event.target?.dataset?.action === 'homeBannerStep'
      this.carouselStart = event.touches.length === 1 ? event.touches[0] : null
    },

    endCarouselSwipe(event) {
      const start = this.carouselStart
      const home = this.carouselForHome
      const homeEdge = this.carouselHomeEdge
      this.cancelCarouselSwipe()
      if (!start || event.touches.length || event.changedTouches.length !== 1) return
      const end = event.changedTouches[0]
      const distance = end.clientX - start.clientX
      if (Math.abs(distance) < 36 || Math.abs(distance) < Math.abs(end.clientY - start.clientY) * 1.35) return
      this.swipedCarousel = !home || homeEdge
      const step = distance < 0 ? '1' : '-1'
      if (home) {
        this.stepHomeBanner(step)
        return
      }
      this.model.action('recommendStep', step)
      this.renderView()
    },

    cancelCarouselSwipe() {
      this.carouselStart = null
      this.carouselForHome = false
      this.carouselHomeEdge = false
    },
    search(event) {
      this.model.query = event.detail.value
      this.renderView()
    },
    inputCustomRestriction({ detail: { value } }) {
      this.model.customRestrictionDraft = value
      this.setData({ customRestrictionDraft: value })
    },
    confirmCustomRestriction({ detail: { value } }) {
      this.handle({ currentTarget: { dataset: { action: 'addCustomRestriction', value } } })
    },
    changeRestrictionCategory({ detail: { value }, currentTarget: { dataset } }) {
      this.model.setCustomRestrictionCategory(Number(value), dataset.value)
      this.renderView()
      if (dataset.value) saveModel(this.model)
    },
    noop() {}
  }
}

module.exports = { createPage }
