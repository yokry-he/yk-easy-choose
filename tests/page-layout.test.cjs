const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const { pathToFileURL } = require('node:url')
const { test } = require('node:test')

const chrome = process.env.CHROME_BIN || (process.platform === 'darwin'
  ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  : 'chromium')

async function checkLayouts(preview) {
  const failures = []
  // 模拟微信 v2 按钮的默认宽度，以及原生 form 内部包装层隔开字段的布局。
  const nativePreview = preview.replace('<style>', '<style>button:not([size=mini]){width:184px;margin-left:auto;margin-right:auto}form{display:block!important}')
    .replace('data.accountAvailable=false;', "data.accountAvailable=true;data.accountPending=false;data.accountAvatarDraft='';")
  const demoPreview = nativePreview.replace(/const productionBuild=(true|false);/, 'const productionBuild=false;')
  // 轮播和备料的操作回归使用固定菜谱集合，菜品不断增加时仍能复现同一条交互路径。
  const layoutPreview = demoPreview.replace(/^const embeddedCatalog=.+;$/m, 'const embeddedCatalog=null;')
    .replace('modules["./model"]={};',
    'modules["./recipes"].recipes = modules["./recipes"].recipes.slice(0, 9);modules["./model"]={};')
  for (const [width, height] of [[320, 504], [320, 568], [390, 844], [430, 932], [1440, 900], [568, 320]]) {
    const themes = (width === 320 && height === 568) || width === 1440
      ? ['light', 'dark', 'pepper', 'celadon', 'night'] : ['light', 'dark']
    for (const theme of themes) {
      const frame = document.createElement('iframe')
      frame.style.cssText = 'display:block;border:0;width:' + width + 'px;height:' + height + 'px'
      const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }))
      // 每个场景从自己的存储键启动，避免上一个主题或测试留下脏状态。
      const storageKey = 'layout-' + width + '-' + height + '-' + theme
      frame.srcdoc = layoutPreview.replace('yk-easy-choose.preview.v1', storageKey)
      document.body.append(frame)
      await loaded
      const page = frame.contentDocument
      const where = width + '×' + height + ' ' + theme
      const rect = selector => page.querySelector(selector)?.getBoundingClientRect()
      const fontSize = selector => parseFloat(frame.contentWindow.getComputedStyle(page.querySelector(selector)).fontSize)
      const compact = width <= 355 || height <= 540
      const sectionGap = compact ? 8 : 12
      const pageGap = compact ? 10 : 14
      const groupGap = compact ? 14 : 20
      const wideType = width >= 430 && height >= 600
      const checkPageInsets = state => {
        const { paddingTop, paddingLeft } = frame.contentWindow.getComputedStyle(page.querySelector('.shell'))
        if (parseFloat(paddingTop) !== (compact ? 11 : wideType ? 20 : 17) ||
          parseFloat(paddingLeft) !== (width <= 355 ? 13 : wideType ? 22 : 19)) {
          failures.push(where + ' ' + state + ' 未使用共享页面边距')
        }
      }
      let themeBackground
      const checkTheme = () => {
        const screen = page.querySelector('.screen.' + theme)
        if (!screen || frame.contentWindow.getComputedStyle(screen).backgroundColor !== themeBackground) {
          throw new Error('切换页面后丢失主题配色')
        }
      }
      const checkHeading = name => {
        if (themeBackground) checkTheme()
        checkPageInsets(name)
        const headings = page.querySelectorAll('.brand-label, .shell > .page-title')
        if (headings.length !== 1 || headings[0].textContent.trim() !== '点饼点酱 - ' + name) {
          throw new Error(name + ' 没有使用统一栏目标题')
        }
        if (page.querySelector('.brandbar [data-value="exclude"]')) {
          throw new Error(name + ' 顶部仍显示忌口快捷按钮')
        }
      }
      const checkChildren = (state, selector, alignment) => {
        const groups = [...page.querySelectorAll(selector)]
        if (!groups.length) throw new Error(state + ' 缺少 ' + selector)
        for (const group of groups) {
          const bounds = group.getBoundingClientRect()
          const items = [...group.children].map(item => item.getBoundingClientRect())
          if (items.some(item => item.left < bounds.left - 0.5 || item.right > bounds.right + 0.5)) {
            failures.push(where + ' ' + state + ' ' + selector + ' 控件超出容器')
            return
          }
          if (items.some((item, index) => items.slice(0, index).some(previous =>
            Math.min(previous.right, item.right) - Math.max(previous.left, item.left) > 0.5 &&
            Math.min(previous.bottom, item.bottom) - Math.max(previous.top, item.top) > 0.5))) {
            failures.push(where + ' ' + state + ' ' + selector + ' 控件重叠')
            return
          }
          if (alignment === 'start' && (!items.length || Math.abs(items[0].left - bounds.left) > 0.5) ||
            alignment === 'full' && items.some(item =>
              Math.abs(item.left - bounds.left) > 0.5 || Math.abs(item.right - bounds.right) > 0.5)) {
            failures.push(where + ' ' + state + ' ' + selector + ' 控件未对齐')
            return
          }
        }
      }
      const checkBlacklistButton = (state, row) => {
        const button = page.querySelector(row + ' [data-action="blacklistAdd"]')
        const caption = button?.querySelector('.action-label')
        const bounds = button?.getBoundingClientRect()
        const label = caption?.getBoundingClientRect()
        if (!bounds || bounds.width < 44 || bounds.height < 44 || !label ||
          caption.textContent.trim() !== '拉黑' ||
          label.left < bounds.left - 0.5 || label.right > bounds.right + 0.5 ||
          label.top < bounds.top - 0.5 || label.bottom > bounds.bottom + 0.5 ||
          !button.getAttribute('aria-label')?.startsWith('加入黑名单：')) {
          failures.push(where + ' ' + state + ' 的黑名单入口缺失、裁切或缺少完整名称')
        }
      }
      const checkGap = (state, leading, following, expected) => {
        const before = rect(leading)
        const after = rect(following)
        if (!before || !after) throw new Error(state + ' 缺少要测量的区块')
        const gap = Math.round((after.top - before.bottom) * 10) / 10
        if (Math.abs(gap - expected) > 0.5) failures.push(where + ' ' + state + ' 间距 ' + gap + 'px，预期 ' + expected + 'px')
        if (Math.abs(after.left - before.left) > 0.5 || Math.abs(after.right - before.right) > 0.5) {
          failures.push(where + ' ' + state + ' 横向边缘未对齐')
        }
        if (page.documentElement.scrollWidth > width) failures.push(where + ' ' + state + ' 页面出现横向滚动')
      }
      const checkChipLabels = (state, selector) => {
        for (const button of page.querySelectorAll(selector)) {
          const bounds = button.getBoundingClientRect()
          const label = button.querySelector('.action-label')?.getBoundingClientRect()
          if (!label || bounds.height < 43.5 || Math.abs(label.top - bounds.top - (bounds.bottom - label.bottom)) > 1) {
            failures.push(where + ' ' + state + ' 标签文字未上下居中 ' + button.textContent.trim())
          }
        }
      }
      const checkTypeLayout = state => {
        for (const selector of ['.taste-options', '.category-grid', '.type-picker-actions', '.category-children .chips']) {
          for (const group of page.querySelectorAll(selector)) {
            const bounds = group.getBoundingClientRect()
            const items = [...group.children].map(item => item.getBoundingClientRect())
            if (items.some(item => item.left < bounds.left - 0.5 || item.right > bounds.right + 0.5)) {
              failures.push(where + ' ' + state + ' ' + selector + ' 按钮超出容器')
            }
            if (items.some((item, index) => items.slice(0, index).some(previous =>
              Math.min(previous.right, item.right) - Math.max(previous.left, item.left) > 0.5 &&
              Math.min(previous.bottom, item.bottom) - Math.max(previous.top, item.top) > 0.5))) {
              failures.push(where + ' ' + state + ' ' + selector + ' 按钮重叠')
            }
            if (selector === '.taste-options' || selector === '.category-grid') {
              if (items.slice(0, 3).some(item => Math.abs(item.top - items[0].top) > 0.5)) {
                failures.push(where + ' ' + state + ' ' + selector + ' 未排成三列')
              }
              if (items.some((item, index) => index % 3 === 0 && Math.abs(item.left - bounds.left) > 0.5)) {
                failures.push(where + ' ' + state + ' ' + selector + ' 不满三列的行未靠左')
              }
            } else if (selector === '.category-children .chips' && Math.abs(items[0].left - bounds.left) > 0.5) {
              failures.push(where + ' ' + state + ' 细分类按钮未靠左')
            }
          }
        }
        const title = rect('.taste-heading')
        const titleLine = parseFloat(frame.contentWindow.getComputedStyle(page.querySelector('.taste-heading')).lineHeight)
        if (title.height > titleLine + 0.5) failures.push(where + ' ' + state + ' 默认首页标题被挤成多行')
        const typeMode = rect('.type-mode')
        const selectedMode = rect('.type-mode [aria-pressed="true"] .type-mode-label')
        const modeButtons = [...page.querySelectorAll('.type-mode .segment')].map(button => button.getBoundingClientRect())
        if (!selectedMode || typeMode.height > 44.5 || selectedMode.height > 36.5 ||
            modeButtons.length !== 2 || modeButtons.some(button => button.width < 43.5 || button.height < 43.5)) {
          failures.push(where + ' ' + state + ' 单选和多选的外观未收紧或点击区不足')
        }
        checkChipLabels(state, '.taste-options .chip, .type-mode .segment, .category-children .chip')
      }
      const checkSheet = state => {
        if (themeBackground) checkTheme()
        const close = rect('.dismiss')
        const body = rect('.sheet-scroll')
        const footer = rect('.sheet-footer')
        const dialog = rect('.dialog')
        if (!close || !body || !dialog || (!footer && !page.querySelector('.library-photo, .profile-avatar-options, .wechat-profile-save'))) {
          throw new Error(state + ' 缺少弹层控件')
        }
        if (close.bottom > body.top + 0.5) failures.push(where + ' ' + state + ' 关闭按钮盖到正文')
        if (Math.abs(close.width - 44) > 0.5 || Math.abs(close.height - 44) > 0.5) {
          failures.push(where + ' ' + state + ' 关闭按钮未保持 44×44')
        }
        if (dialog.top < 0 || (footer ?? body).bottom > height + 0.5) failures.push(where + ' ' + state + ' 弹层超出视口')
        const scroll = page.querySelector('.sheet-scroll')
        if (scroll.scrollWidth > scroll.clientWidth + 1) failures.push(where + ' ' + state + ' 弹层横向溢出')
        const spacing = frame.contentWindow.getComputedStyle(page.querySelector('.dialog')).rowGap
        if (parseFloat(spacing) !== (compact ? 8 : 10)) failures.push(where + ' ' + state + ' 弹层未使用共享间距')
      }
      const checkPhotoSheet = async state => {
        checkSheet(state)
        const image = page.querySelector('.library-photo')
        await image.decode()
        const body = page.querySelector('.sheet-scroll')
        const bounds = image.getBoundingClientRect()
        const viewport = body.getBoundingClientRect()
        const fit = frame.contentWindow.getComputedStyle(image).objectFit
        const keepsRatio = Math.abs(bounds.width * image.naturalHeight / image.naturalWidth - bounds.height) <= 1
        if ((fit !== 'contain' && !keepsRatio) || bounds.bottom > viewport.bottom + .5 ||
            bounds.left < viewport.left - .5 || bounds.right > viewport.right + .5 ||
            body.scrollHeight > body.clientHeight + 1) {
          failures.push(where + ' ' + state + ' 未在一屏完整显示')
        }
      }
      const search = value => {
        const input = page.querySelector('.search')
        input.value = value
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }
      const click = (action, value) => {
        const selector = '[data-action="' + action + '"]' + (value == null ? '' : '[data-value="' + value + '"]')
        const button = page.querySelector(selector)
        if (!button || button.disabled) throw new Error('控件不可用 ' + selector)
        button.click()
      }
      const checkSelection = count => {
        if (frame.contentWindow.location.hash || page.querySelector('.recommend-intro, .recommend-deck, .empty')) {
          throw new Error('首页提前显示了结果')
        }
        if (page.querySelectorAll('.taste-options [aria-pressed="true"]').length !== count) {
          throw new Error('首页没有保留已选口味')
        }
      }
      const confirm = () => {
        click('confirmRecommend')
        if (frame.contentWindow.location.hash !== '#results' || page.querySelector('.taste-entry, .nav')) {
          throw new Error('确定后没有打开独立结果页')
        }
      }
      const checkRandomRoute = selector => {
        if (frame.contentWindow.location.hash !== '#results' || page.querySelector('.taste-entry, .nav')) {
          throw new Error('随机抽菜没有打开独立结果页')
        }
        checkResult('随机抽菜', selector)
      }
      const back = async (selector = '.taste-confirm', action = 'backRecommend') => {
        const navigated = new Promise(resolve => frame.contentWindow.addEventListener('popstate', resolve, { once: true }))
        click(action)
        await navigated
        if (!page.querySelector(selector)) throw new Error('返回后没有恢复结果页的来源')
      }
      const checkFullButton = (state, selector) => {
        const button = page.querySelector(selector)
        if (!button) return
        const parent = button.parentElement
        const bounds = parent.getBoundingClientRect()
        const style = frame.contentWindow.getComputedStyle(parent)
        const left = bounds.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft)
        const right = bounds.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight)
        const action = button.getBoundingClientRect()
        if (Math.abs(left - action.left) > 0.5 || Math.abs(right - action.right) > 0.5) {
          failures.push(where + ' ' + state + ' ' + selector + ' 未填满操作区')
        }
      }
      const checkActionPair = state => {
        const [first, second] = [...page.querySelectorAll('.recommend-actions > button')].map(button => button.getBoundingClientRect())
        checkChildren(state, '.recommend-actions')
        if (!first || !second || Math.abs(first.top - second.top) > 0.5 || Math.abs(first.width - second.width) > 0.5) {
          failures.push(where + ' ' + state + ' 两个主要操作未同行等宽')
        }
      }
      const checkResult = (state, selector) => {
        checkTheme()
        checkPageInsets(state)
        checkGap(state, '.recommend-intro', selector, sectionGap)
        checkChildren(state, '.recommend-toolbar')
        if (page.querySelector('.recommend-toolbar [data-value="exclude"]')) {
          throw new Error(state + ' 顶部仍显示忌口快捷按钮')
        }
        if (selector === '.recommend-deck') {
          checkActionPair(state)
          checkChildren(state, '.dish-result-tools')
          checkFullButton(state, '.dish-name-open')
          const stage = rect('.recommend-stage')
          const open = rect('.dish-cover-open')
          const next = rect('.recommend-next')
          const previous = rect('.recommend-prev')
          if (next && previous ? open.left < previous.right - 0.5 || open.right > next.left + 0.5 ||
            open.width < stage.width / 2 || next.right > stage.right + 0.5 :
            Math.abs(open.width - stage.width) > 0.5) {
            failures.push(where + ' ' + state + ' 轮播边缘点击区覆盖主图或超出容器')
          }
        } else {
          checkChildren(state, '.home-card-stack .empty')
        }
      }
      const checkRecipe = (dish, backLabel) => {
        checkTheme()
        if (!frame.contentWindow.location.hash.startsWith('#recipe/') || page.querySelector('.dialog, .dish-page, .recommend-deck') ||
          page.querySelector('.recipe-page-title')?.textContent !== dish + '的做法' ||
          page.querySelector('[data-action="backRecipe"]')?.textContent.trim() !== backLabel) {
          throw new Error('菜谱没有作为独立页面打开或返回入口错误')
        }
        if (!page.querySelector('.recipe-ingredient') || !page.querySelector('.recipe-step')) throw new Error('独立菜谱缺少食材或步骤')
        if (fontSize('.recipe-page-title') !== (width <= 355 ? 26 : wideType ? 32 : 31) ||
          fontSize('.recipe-step-copy .sub') < 14) failures.push(where + ' 菜谱标题或正文字号不符合对应屏幕的规则')
        checkPageInsets('完整菜谱')
        checkGap('菜谱食材和做法', '.recipe-ingredients', '.recipe-instructions', pageGap)
        for (const group of ['.prep-stepper', '.prep-list-header', '.prep-row-main', '.prep-check', '.recipe-sources']) {
          checkChildren('菜谱', group)
        }
        checkChildren('菜谱顶部操作', '.recipe-toolbar')
        if (page.querySelector('.prep-replacement')) checkChildren('菜谱替代项', '.prep-replacement')
        if ([...page.querySelectorAll('.prep-stepper-button')].some(button => Math.abs(button.getBoundingClientRect().width - 44) > 0.5)) {
          failures.push(where + ' 菜谱份数按钮未保持 44px')
        }
        checkFullButton('菜谱', '.recipe-confirm')
      }
      const checkDelivery = (dish, backLabel, tab) => {
        checkTheme()
        if (!frame.contentWindow.location.hash.startsWith('#delivery/') || page.querySelector('.dialog, .dish-page, .recommend-deck') ||
          page.querySelector('.delivery-page-title')?.textContent !== dish ||
          page.querySelector('[data-action="backDelivery"]')?.textContent.trim() !== backLabel) {
          throw new Error('外卖没有作为独立页面打开或返回入口错误')
        }
        if (page.querySelectorAll('.delivery-platforms .chip').length !== 4 ||
          page.querySelector('.delivery-platforms [aria-pressed="true"]')?.dataset.value !== tab) {
          throw new Error('外卖平台和附近商家标签不齐或入口选错')
        }
        checkPageInsets('外卖')
        checkGap('外卖菜品和商家列表', '.delivery-page .dish-page-hero', '.delivery-options', pageGap)
        checkChildren('外卖平台', '.delivery-platforms')
        checkChipLabels('外卖平台', '.delivery-platforms .chip')
        if (page.querySelector('.delivery-shop')) {
          checkChildren('外卖商家', '.delivery-shop')
          if (rect('.delivery-link').width > rect('.delivery-shop').width / 2) failures.push(where + ' 外卖按钮挤压商家名称')
        }
        checkFullButton('外卖', '.delivery-confirm')
        const search = rect('.delivery-search')
        if (search && (Math.abs(search.left - rect('.delivery-platforms').left) > 0.5 ||
          Math.abs(search.right - rect('.delivery-platforms').right) > 0.5)) failures.push(where + ' 外卖搜索与平台区未对齐')
      }
      const checkPhotoInsets = () => {
        const card = rect('.recommend-deck')
        const stage = rect('.recommend-stage')
        const cover = rect('.recommend-front')
        if (!card || !stage || !cover) throw new Error('缺少菜图或结果卡')
        const bounds = page.querySelector('.recommend-single') ? cover : stage
        const top = bounds.top - card.top
        if (Math.abs(top - (bounds.left - card.left)) > .5 || Math.abs(top - (card.right - bounds.right)) > .5) {
          throw new Error('菜图上方与左右留白不一致')
        }
      }
      const checkDishDetail = async trigger => {
        const photo = page.querySelector('.recommend-front')
        if (!photo?.getAttribute('src')) throw new Error('当前菜没有配图')
        page.querySelector(trigger).click()
        checkTheme()
        checkPageInsets('菜品详情')
        const cover = page.querySelector('.dish-detail-photo')
        if (!frame.contentWindow.location.hash.startsWith('#dish/') || page.querySelector('.dialog') ||
          page.querySelector('.dish-page-title')?.textContent !== photo.alt || cover?.src !== photo.src) {
          throw new Error('详情菜名或图片与结果不一致')
        }
        if (!page.querySelector('.dish-page-facts') || !page.querySelector('.dish-page-ingredients') ||
          page.documentElement.scrollWidth > width) throw new Error('菜品详情缺少关键内容或出现溢出')
        checkFullButton('菜品详情', '.dish-page-recipe-link')
        checkActionPair('菜品详情')
        checkChildren('菜品详情', '.dish-page .dish-result-tools')
        await back('.recommend-front', 'backDetail')
        if (page.querySelector('.recommend-front')?.alt !== photo.alt) throw new Error('关闭详情后切换了菜品')
      }
      try {
        click('nav', '3')
        checkHeading('我的')
        const choices = [...page.querySelectorAll('.theme-options [data-action="theme"]')]
        if (choices.length !== 6) throw new Error('我的页面未直接显示六个主题选项')
        checkChildren('我的 · 外观', '.theme-options')
        if (choices.some(choice => choice.getBoundingClientRect().height < 44 || choice.scrollWidth > choice.clientWidth)) {
          throw new Error('主题选项点击区过小或文案溢出')
        }
        const originalBackground = frame.contentWindow.getComputedStyle(page.querySelector('.screen')).backgroundColor
        choices.find(choice => choice.dataset.value === theme).focus()
        click('theme', theme)
        themeBackground = frame.contentWindow.getComputedStyle(page.querySelector('.screen')).backgroundColor
        if (page.querySelector('.dialog') || page.querySelector('.theme-option[aria-pressed="true"]')?.dataset.value !== theme ||
            page.activeElement.dataset.value !== theme ||
            JSON.parse(page.defaultView.localStorage.getItem(storageKey)).theme !== theme ||
            (['pepper', 'celadon', 'night'].includes(theme) && originalBackground === themeBackground)) {
          throw new Error('主题未一键切换、保存或保持焦点')
        }
        click('nav', '0')
        checkHeading('首页')
        checkTheme()
        click('nav', '1')
        search('酸辣粉')
        click('previewLibraryPhoto', '酸辣粉')
        await checkPhotoSheet('列表 · 酸辣粉图')
        const suanlafenPhoto = page.querySelector('.library-photo')
        if (suanlafenPhoto.naturalWidth * 9 !== suanlafenPhoto.naturalHeight * 16) {
          failures.push(where + ' 酸辣粉未使用横向封面')
        }
        click('close')
        search('')
        click('nav', '0')
        checkTypeLayout('初始首页')
        const homeBanner = page.querySelector('.home-banner-stage')
        const banners = [...homeBanner.querySelectorAll('.recommend-photo')]
        if (banners.length !== 5 || banners.some(photo => !photo.src.startsWith('data:image/jpeg;base64,'))) {
          throw new Error('首页未载入五张随包横幅')
        }
        const sides = () => ['left', 'front', 'right'].map(side => homeBanner.querySelector('.recommend-' + side)?.dataset.slot)
        const activeBanner = () => sides()[1]
        const checkBannerSides = () => {
          if (sides().some(side => !side) || new Set(sides()).size !== 3) throw new Error('首页轮播左右图缺失或重复')
          const stage = homeBanner.getBoundingClientRect()
          for (const side of ['left', 'right']) {
            const rect = homeBanner.querySelector('.recommend-' + side).getBoundingClientRect()
            const front = homeBanner.querySelector('.recommend-front').getBoundingClientRect()
            const peek = side === 'left' ? front.left - Math.max(stage.left, rect.left) : Math.min(stage.right, rect.right) - front.right
            if (peek <= 10) throw new Error('首页侧图在窄屏被遮挡')
          }
        }
        if (page.querySelector('.home-banner').querySelectorAll('button').length !== 2) throw new Error('首页仍有下方轮播控件')
        if (activeBanner() !== 'duo') throw new Error('首页未先展示双侠横幅')
        checkBannerSides()
        click('homeBannerStep', '-1')
        if (activeBanner() !== 'saved') throw new Error('第一张左侧未衔接到最后一张')
        click('homeBannerStep', '1')
        click('homeBannerStep', '1')
        if (activeBanner() !== 'feast' || homeBanner.querySelector('.recommend-photo') !== banners[0]) throw new Error('首页切换未保留照片节点')
        homeBanner.querySelector('.recommend-prev').dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
        if (activeBanner() !== 'duo') throw new Error('首页轮播不能用方向键向左切换')

        page.querySelector('.random-link').click()
        checkRandomRoute('.recommend-deck')
        checkPhotoInsets()
        await checkDishDetail('.dish-cover-open')
        const firstDish = page.querySelector('.recommend-front').alt
        click('draw', 'all')
        checkRandomRoute('.recommend-deck')
        if (page.querySelector('.recommend-front').alt === firstDish) throw new Error('换一个重复抽到了同一道菜')
        await back()
        checkSelection(1)
        if (page.querySelectorAll('.category').length !== 6 || page.querySelector('[data-value="filters"], [data-action="prefer"]')) {
          throw new Error('首页未保持六个常用类型或仍有旧偏好区')
        }
        click('selectType', '饭类')
        click('selectType', '粥或汤')
        checkSelection(1)
        if (page.querySelectorAll('.category-on').length !== 1) throw new Error('默认类型不是单选')
        confirm()
        checkResult('按类型确认', '.recommend-deck')
        if (!page.querySelector('.dish-result-tags').textContent.trim().startsWith('粥或汤')) throw new Error('没有按所选类型推荐')
        await back()
        if (page.querySelector('.category-on')?.textContent.trim() !== '粥或汤') throw new Error('返回后没有保留已选类型')
        click('recommendTaste', '麻')
        confirm()
        checkResult('类型和口味无匹配', '.empty')
        await back()
        checkSelection(1)

        click('selectType', 'any')
        click('recommendTaste', 'any')
        click('setTypeMode', 'multi')
        click('selectType', '饭类')
        click('toggleTypes')
        checkTypeLayout('展开全部类型')
        const rootTypes = [...page.querySelectorAll('.category-grid [data-action="selectType"]')]
        const children = [...page.querySelectorAll('.category-children [data-action="selectType"]')]
        const values = [...rootTypes, ...children].map(button => button.dataset.value)
        if (rootTypes.length < 7 || children.length !== 8 || new Set(values).size !== values.length ||
          !page.querySelector('.category-child-row[aria-label="饭类"] [data-value="盖饭"]') ||
          page.querySelector('.category-children [data-value="蒸菜"]')) {
          throw new Error('展开后主类别与细分类没有正确分层')
        }
        click('selectType', '甜品')
        if (page.querySelectorAll('.category-on').length !== 2) throw new Error('切换多选后未保留两个类型')
        checkGap('展开后确认按钮', '.type-picker', '.taste-confirm', sectionGap)
        click('toggleTypes')
        if (!page.querySelector('.type-hidden-count') || page.querySelectorAll('.category').length !== 6) {
          throw new Error('收起后遗失了更多类型的选中提示')
        }
        click('setTypeMode', 'single')
        click('toggleTypes')
        if (page.querySelectorAll('.category-on').length !== 1 || page.querySelector('.category-on').dataset.value !== '甜品') {
          throw new Error('恢复单选后没有保留最近所选类型')
        }
        click('selectType', 'any')
        if (page.querySelector('.category-on')) throw new Error('不限没有清除已选类型')
        click('toggleTypes')

        if (page.querySelectorAll('.taste-options .chip').length !== 9) throw new Error('首页口味选项不全')
        checkGap('食物类型放在口味之后', '.taste-options', '.type-picker', sectionGap)
        checkGap('确定按钮', '.type-picker', '.taste-confirm', sectionGap)
        click('recommendTaste', '辣')
        checkSelection(1)
        confirm()
        checkResult('多道口味推荐', '.recommend-deck')
        if (page.querySelector('.recommend-names')) throw new Error('仍然显示了多余的菜名按钮')
        page.querySelector('.recommend-next').click()
        if (page.querySelector('.recommend-front').alt !== '回锅肉') throw new Error('点击后一道菜图没有切换')
        checkPhotoInsets()
        await checkDishDetail('.dish-name-open')
        if (!page.querySelector('.recommend-left') || !page.querySelector('.recommend-right')) {
          throw new Error('最后一道菜缺少侧边预览')
        }
        const incomingPhoto = page.querySelector('.recommend-right')
        click('recommendStep', '1')
        if (page.querySelector('.recommend-front') !== incomingPhoto ||
          incomingPhoto.alt !== '酸辣粉') throw new Error('首尾切换未沿用原照片')
        click('recommendStep', '-1')
        if (page.querySelector('.recommend-front').alt !== '回锅肉') throw new Error('向前循环失败')
        await back()
        checkSelection(1)
        click('recommendTaste', '酸')
        checkSelection(2)
        confirm()
        checkResult('酸辣同时匹配', '.recommend-deck')
        if (page.querySelectorAll('.recommend-photo').length !== 1 ||
          page.querySelector('.recommend-edge')) throw new Error('单道结果应只显示主图')
        await back()
        click('nav', '3')
        click('sheet', 'exclude')
        click('exclude', '花生')
        click('close')
        click('nav', '0')
        confirm()
        checkResult('忌口过滤后的空结果', '.empty')
        await back()
        checkSelection(2)
        click('recommendTaste', '酸')
        confirm()
        page.querySelector('.recommend-prev').click()
        if (page.querySelector('.recommend-left')?.alt !== '回锅肉' ||
          page.querySelector('.recommend-right')?.alt !== '回锅肉') throw new Error('两道菜时缺少侧边预览')
        click('recipe', '麻婆豆腐')
        checkRecipe('麻婆豆腐', '返回结果')
        click('prepCheck', 'tofu')
        click('prepCheck', 'wok')
        click('prepServings', '1')
        const tofu = page.querySelector('[data-action="prepCheck"][data-value="tofu"]')
        const wok = page.querySelector('[data-action="prepCheck"][data-value="wok"]')
        if (!tofu?.textContent.includes('450 克') || !tofu.querySelector('.prep-review') || wok?.getAttribute('aria-checked') !== 'true') {
          throw new Error('改份量后未正确更新食材和厨具的勾选状态')
        }
        const steps = page.querySelector('.recipe-instructions').textContent
        if (!steps.includes('240 毫升') || !steps.includes('30 毫升') || !steps.includes('71°C')) throw new Error('分步用水或火候数值未正确同步')
        click('prepReplace', 'mince')
        if (!page.querySelector('.recipe-instructions').textContent.includes('猪肉末 120 克')) throw new Error('替换项未同步至做法')
        click('prepFilter')
        if (page.querySelector('[data-action="prepCheck"][data-value="wok"]')) throw new Error('只看未备仍展示已备厨具')
        checkRecipe('麻婆豆腐', '返回结果')
        await back('.recommend-front', 'backRecipe')
        if (page.querySelector('.recommend-front')?.alt !== '麻婆豆腐') throw new Error('菜谱返回后没有保留当前菜')
        click('detail', '麻婆豆腐')
        click('recipe', '麻婆豆腐')
        checkRecipe('麻婆豆腐', '返回菜品详情')
        if (page.querySelector('.prep-servings-value').textContent.trim() !== '3 人份') throw new Error('从详情重开菜谱时丢失本次份量')
        const confirmed = new Promise(resolve => frame.contentWindow.addEventListener('popstate', resolve, { once: true }))
        click('confirmMeal', '麻婆豆腐')
        await confirmed
        if (frame.contentWindow.location.hash !== '#results') throw new Error('确认后没有返回选定结果')
        checkResult('这顿已选', '.recommend-deck')
        if (page.querySelector('.recommend-page-title').textContent !== '这顿已选') throw new Error('确认自己做后未显示选定状态')
        click('editMeal')
        click('nearby', '麻婆豆腐')
        checkDelivery('麻婆豆腐', '返回结果', 'nearby')
        if (page.querySelector('.shop-row') || !page.querySelector('.delivery-list .empty')) throw new Error('附近无数据时未显示空态')
        const deliveryHash = frame.contentWindow.location.hash
        click('platform', 'taobao')
        if (!page.querySelector('.delivery-shop') || frame.contentWindow.location.hash !== deliveryHash) {
          throw new Error('切换平台未在同一页展示对应的模拟门店')
        }
        checkDelivery('麻婆豆腐', '返回结果', 'taobao')
        await back('.recommend-deck', 'backDelivery')
        click('resultDetail', '麻婆豆腐')
        click('delivery', '麻婆豆腐')
        checkDelivery('麻婆豆腐', '返回菜品详情', 'meituan')
        await back('.dish-page-title', 'backDelivery')
        click('delivery', '麻婆豆腐')
        const deliveryConfirmed = new Promise(resolve => frame.contentWindow.addEventListener('popstate', resolve, { once: true }))
        click('confirmMeal', '麻婆豆腐')
        await deliveryConfirmed
        if (frame.contentWindow.location.hash !== '#results') throw new Error('确认外卖后没有返回选定结果')
        await back('.taste-confirm', 'homeFromResult')
        checkSelection(1)

        click('nav', '1')
        checkHeading('菜品库')
        if (fontSize('.brand-label') !== (width <= 355 ? 17 : wideType ? 21 : 20)) {
          failures.push(where + ' 菜品库标题未按宽度适配字号')
        }
        const toolbarBounds = rect('.library-toolbar')
        if (rect('.brandbar').bottom > toolbarBounds.top) throw new Error('菜品库品牌标题未放在搜索工具栏上方')
        const toolbarItems = [...page.querySelector('.library-toolbar').children].map(item => item.getBoundingClientRect())
        if (toolbarBounds.height < 51.5 || toolbarBounds.height > 56.5 || toolbarItems.length !== 4 ||
            toolbarItems.some(item => item.height < 43.5 || item.width < 43.5 || Math.abs(item.top - toolbarItems[0].top) > 0.5) ||
            rect('.search').width < 65) {
          failures.push(where + ' 菜品库工具栏未保持单行或控件尺寸不足')
        }
        click('libraryLike', '番茄鸡蛋盖饭')
        const unselectedHeart = page.querySelector('[data-action="libraryToggleLikes"] img').src
        click('libraryToggleLikes')
        const likesToggle = page.querySelector('[data-action="libraryToggleLikes"]')
        if (page.querySelectorAll('.library-results .food-row').length !== 1 ||
          likesToggle.getAttribute('aria-pressed') !== 'true' || likesToggle.querySelector('img').src === unselectedHeart ||
          page.querySelector('.library-results [data-action="libraryLike"]')?.getAttribute('aria-pressed') !== 'true' ||
          page.querySelector('.library-result-count').textContent.trim() !== '共 1 道') {
          throw new Error('菜品库喜欢筛选未生效')
        }
        click('libraryLike', '番茄鸡蛋盖饭')
        if (!page.querySelector('.library-results .empty') || page.querySelector('.library-result-count').textContent.trim() !== '共 0 道') {
          throw new Error('取消喜欢后未清空列表或更新浮标')
        }
        click('libraryToggleLikes')
        if (page.querySelector('[data-action="moreLibrary"]')) {
          throw new Error('菜品库仍显示手动加载按钮')
        }
        checkChildren('菜品库操作栏', '.library-toolbar')
        checkChildren('菜品库列表', '.library-results .food-row')
        checkChildren('菜品库列表操作组', '.library-results .food-row .food-row-actions')
        checkBlacklistButton('菜品库列表', '.library-results .food-row')
        if (rect('.library-filter-tool').width > 84.5 || rect('.library-results .mini').width > 96) {
          failures.push(where + ' 菜品库按钮过宽')
        }
        const checkCountPlacement = () => {
          const count = page.querySelector('.library-result-count')
          const countBounds = count.getBoundingClientRect()
          const brand = rect('.brandbar .brand')
          const header = rect('.brandbar')
          const results = rect('.library-scroll')
          if (Math.abs(rect('.nav').top - results.bottom) > 1) {
            throw new Error('菜品列表和底栏之间仍有空带')
          }
          if (!count.closest('.brandbar') || countBounds.left < brand.right - 0.5 ||
            countBounds.right > header.right + 0.5 || countBounds.top < header.top - 0.5 ||
            countBounds.bottom > header.bottom + 0.5 || count.scrollWidth > count.clientWidth + 1) {
            throw new Error('菜品数量未完整显示在标题旁')
          }
        }
        checkCountPlacement()
        if (page.querySelectorAll('.library-results .food-row').length !== 36) throw new Error('菜库首批展示数量不正确')
        let firstRow = page.querySelector('.library-results .food-row')
        let thumbnail = firstRow.querySelector('.library-thumbnail')
        if (!thumbnail?.getAttribute('src')?.startsWith('data:image/jpeg') || thumbnail.loading !== 'lazy') {
          throw new Error('菜品库未显示延迟加载的菜品配图')
        }
        const photoButton = thumbnail.closest('[data-action="previewLibraryPhoto"]')
        if (!photoButton || photoButton === firstRow.querySelector('[data-action="detail"]')) throw new Error('缩略图与详情入口没有分开')
        const photo = thumbnail.getAttribute('src')
        photoButton.focus()
        photoButton.click()
        const preview = page.querySelector('.library-photo')
        if (frame.contentWindow.location.hash || preview?.getAttribute('src') !== photo ||
          preview.getBoundingClientRect().width <= 46) throw new Error('点击缩略图没有留在菜品库显示大图')
        await checkPhotoSheet('菜品大图')
        click('close')
        if (page.querySelector('.library-photo') || page.activeElement.dataset.action !== 'previewLibraryPhoto') {
          throw new Error('大图关闭后未恢复缩略图焦点')
        }
        firstRow = page.querySelector('.library-results .food-row')
        thumbnail = firstRow.querySelector('.library-thumbnail')
        thumbnail.dispatchEvent(new frame.contentWindow.Event('error'))
        if (!thumbnail.getAttribute('src')?.startsWith('data:image/png') || !thumbnail.closest('button').disabled) {
          throw new Error('配图加载失败后没有回退图标或禁用大图')
        }
        const libraryScroll = page.querySelector('.library-scroll')
        if (!libraryScroll || libraryScroll.clientHeight <= 0 || libraryScroll.scrollHeight <= libraryScroll.clientHeight) {
          throw new Error('菜品列表缺少可滚动区域')
        }
        const pinned = ['.brandbar', '.library-toolbar', '.searchbar', '.library-filter-tool', '[data-action="libraryToggleLayout"]', '.library-result-count', '.nav']
        const pinnedTops = pinned.map(selector => rect(selector).top)
        libraryScroll.scrollTop = libraryScroll.scrollHeight
        // 虚拟时间下 iframe 的原生 scroll 派发受 Chrome 渲染节拍影响，滚动坐标本身仍由浏览器计算。
        libraryScroll.dispatchEvent(new frame.contentWindow.Event('scroll'))
        if (page.querySelectorAll('.library-results .food-row').length <= 36 ||
          page.querySelector('.library-results .food-row') !== firstRow ||
          page.querySelector('.library-more') || libraryScroll.scrollTop <= 0) {
          throw new Error('滚动追加下一批后未保留已显示列表和位置，或未在末批停下')
        }
        if (frame.contentWindow.scrollY || pinned.some((selector, index) => Math.abs(rect(selector).top - pinnedTops[index]) > 0.5)) {
          throw new Error('滚动时标题、工具栏、结果数量与底栏应固定')
        }
        libraryScroll.scrollTop = libraryScroll.scrollHeight
        checkCountPlacement()
        const lastRow = rect('.library-results .food-row:last-child')
        const scrollBounds = rect('.library-scroll')
        if (lastRow.top < scrollBounds.top - 1 || lastRow.bottom > scrollBounds.bottom + 1) {
          throw new Error('列表滚动到底部时最后一行未完整显示')
        }
        const libraryOffset = libraryScroll.scrollTop
        click('detail', firstRow.querySelector('[data-action="detail"]').dataset.value)
        await back('.library-scroll', 'backDetail')
        if (Math.abs(page.querySelector('.library-scroll').scrollTop - libraryOffset) > 1) {
          throw new Error('查看详情返回后丢失菜品库滚动位置')
        }
        search('豆沙包')
        if (!page.querySelector('.library-results [data-action="detail"][data-value="豆沙包"]')) {
          throw new Error('搜索未覆盖首批结果之外的菜品')
        }
        if (page.querySelector('.library-scroll').scrollTop !== 0) throw new Error('搜索后滚动区域未回到顶部')
        search('')
        if (page.querySelectorAll('.library-results .food-row').length !== 36) throw new Error('清空搜索后未重置首批显示数量')
        checkGap('菜品库工具栏与滚动区', '.library-toolbar', '.library-scroll', 0)
        checkGap('菜品库列表', '.library-toolbar', '.food-row', 0)
        search('无匹配的菜谱名称')
        checkGap('菜品库空态', '.library-toolbar', '.empty', sectionGap)
        search('麻婆豆腐')
        click('sheet', 'libFilters')
        click('libCuisine', '川菜')
        click('libFlavor', '辣')
        click('close')
        const toggleCards = page.querySelector('[data-action="libraryToggleLayout"]')
        toggleCards.focus()
        toggleCards.click()
        const card = page.querySelector('.library-card')
        const cardPhoto = rect('.library-card .library-thumbnail-button')
        const cardLabel = rect('.library-card .row-main')
        const cardDesc = page.querySelector('.library-card-description')
        const layout = page.querySelector('[data-action="libraryToggleLayout"]')
        if (!card || !cardPhoto || !cardLabel || !cardDesc?.textContent.trim() ||
            cardPhoto.width < 220 || Math.abs(cardPhoto.width * 9 / 16 - cardPhoto.height) > 1 ||
            cardLabel.top < cardPhoto.bottom - .5 || rect('.library-card .library-like-button').top < cardLabel.bottom - .5 ||
            page.querySelector('.search').value !== '麻婆豆腐' || layout !== page.activeElement ||
            !layout.querySelector('.library-view-cards') || !layout.getAttribute('aria-label').includes('大卡片') ||
            page.querySelector('.library-filter-count')?.textContent !== '2' ||
            JSON.parse(page.defaultView.localStorage.getItem(storageKey)).libraryLayout !== 'cards') {
          throw new Error('大卡片未保留查询、焦点或显示整行大图与下方文字')
        }
        checkChildren('菜品库工具栏', '.library-toolbar')
        checkChildren('菜品库大卡片', '.library-card')
        checkChildren('菜品库大卡片操作组', '.library-card .food-row-actions')
        checkBlacklistButton('菜品库大卡片', '.library-card')
        checkCountPlacement()
        checkGap('菜品库大卡片', '.library-toolbar', '.library-card', sectionGap)
        if (fontSize('.library-card .row-title') !== (width <= 355 ? 16 : wideType ? 19 : 18) || fontSize('.library-card-description') < 14) {
          failures.push(where + ' 大卡片未区分响应式菜名与正文字号')
        }
        if (width === 320 && height === 504 && rect('.library-card .row-title').bottom > rect('.library-scroll').bottom) {
          failures.push(where + ' 短屏首张大卡片未完整显示菜名')
        }
        click('previewLibraryPhoto', '麻婆豆腐')
        await checkPhotoSheet('大卡片 · 横版菜图')
        click('close')
        const failedCover = page.querySelector('.library-card .library-thumbnail')
        failedCover.dispatchEvent(new frame.contentWindow.Event('error'))
        if (!failedCover.classList.contains('library-thumbnail-fallback') || failedCover.getBoundingClientRect().width > 48) {
          throw new Error('大卡片配图失败后放大了占位图标')
        }
        click('libraryLike', '麻婆豆腐')
        click('libraryToggleLikes')
        if (!page.querySelector('.library-card [data-action="libraryLike"][aria-pressed="true"]')) {
          throw new Error('大卡片未保留喜欢或筛选')
        }
        click('libraryToggleLikes')
        click('libraryLike', '麻婆豆腐')
        const saveText = page.querySelector('.library-card [data-action="save"]').textContent
        click('save', '麻婆豆腐')
        if (page.querySelector('.library-card [data-action="save"]').textContent === saveText) throw new Error('大卡片无法加入清单')
        click('save', '麻婆豆腐')
        click('detail', '麻婆豆腐')
        if (!page.querySelector('.dish-page-recipe .recipe-facts')) throw new Error('有完整菜谱的详情缺少做菜速览')
        click('recipe', '麻婆豆腐')
        checkRecipe('麻婆豆腐', '返回菜品详情')
        if (page.querySelector('.recipe-confirm')) throw new Error('从菜库浏览时出现了本次选餐确认')
        await back('.dish-page-title', 'backRecipe')
        click('delivery', '麻婆豆腐')
        checkDelivery('麻婆豆腐', '返回菜品详情', 'meituan')
        if (page.querySelector('.delivery-confirm')) throw new Error('从菜库查看外卖时出现了选餐确认')
        await back('.dish-page-title', 'backDelivery')
        click('openDishResult', '麻婆豆腐')
        checkResult('菜库选餐', '.recommend-deck')
        await back('.search')
        if (!page.querySelector('.library-card')) throw new Error('从详情返回后未保留大卡片')
        click('sheet', 'libFilters')
        click('libCuisine', '川菜')
        click('libFlavor', '辣')
        click('close')
        search('')
        const firstCard = page.querySelector('.library-card')
        const cardScroll = page.querySelector('.library-scroll')
        cardScroll.scrollTop = cardScroll.scrollHeight
        cardScroll.dispatchEvent(new frame.contentWindow.Event('scroll'))
        if (page.querySelectorAll('.library-card').length <= 36 || page.querySelector('.library-card') !== firstCard) {
          throw new Error('大卡片滚动时未追加或保留旧卡片')
        }
        click('libraryToggleLayout')
        if (page.querySelector('.library-card') || !page.querySelector('.library-results .food-row') ||
          !page.querySelector('.library-view-list') || page.querySelector('.library-filter-count')) {
          throw new Error('大卡片无法切回列表')
        }
        click('sheet', 'libFilters')
        checkSheet('菜品库筛选')
        checkChildren('菜品库筛选', '.sheet-scroll .chips', 'start')
        checkChipLabels('菜品库筛选', '.sheet-scroll .chip')
        if (!page.querySelector('.category-child-row[aria-label="饭类"] [data-action="libType"][data-value="盖饭"]')) {
          throw new Error('菜品库缺少主分类下的细分类选项')
        }
        click('close')

        click('nav', '2')
        checkHeading('历史和清单')
        const checkActivityPhoto = () => {
          const thumbnail = page.querySelector('.activity-scroll .library-thumbnail')
          const photo = thumbnail?.getAttribute('src')
          if (!photo?.startsWith('data:image/jpeg') || thumbnail.loading !== 'lazy' ||
            Math.abs(thumbnail.getBoundingClientRect().width - 46) > 0.5) {
            throw new Error('历史和清单未使用菜品库的缩略图')
          }
          click('previewLibraryPhoto')
          if (frame.contentWindow.location.hash || page.querySelector('.library-photo')?.getAttribute('src') !== photo) {
            throw new Error('历史和清单未在当前列表显示大图')
          }
          click('close')
          if (Math.abs(rect('.activity-scroll').bottom - rect('.nav').top) > 1) {
            throw new Error('历史和清单的滚动区域未铺至底栏')
          }
        }
        checkGap('清单空态', '.tabs', '.empty', sectionGap)
        checkChildren('清单空态', '.empty')
        checkChildren('历史清单切换', '.list-pane .tabs')
        click('section', '历史')
        checkGap('历史列表', '.tabs', '.food-row', sectionGap)
        checkChildren('历史列表', '.food-row')
        checkChildren('历史列表操作组', '.food-row .food-row-actions')
        checkBlacklistButton('历史列表', '.food-row')
        checkActivityPhoto()
        if (rect('.history-delete').width !== 44 || rect('.food-row .row-copy').width < 90) {
          failures.push(where + ' 历史操作挤占菜名或删除按钮不是 44px')
        }
        if (page.querySelectorAll('[data-action="deleteEntry"]').length !== 1 ||
          !page.querySelector('.food-row').textContent.includes('点外卖')) throw new Error('历史记录重复或未更新吃法')
        click('openDishResult', '麻婆豆腐')
        checkResult('历史再选', '.recommend-deck')
        await back('.history-repeat')
        click('blacklistAdd', '麻婆豆腐')
        if (page.querySelector('.food-row') || !page.querySelector('.activity-scroll .empty') ||
          !page.querySelector('[data-action="section"][data-value="历史"]').textContent.trim().endsWith(' 0')) {
          throw new Error('历史中仍显示或计入拉黑的菜品')
        }
        click('section', '黑名单')
        click('blacklistRemove', '麻婆豆腐')
        click('section', '历史')
        if (!page.querySelector('.history-repeat:not(:disabled)')) throw new Error('移出黑名单后没有恢复历史')
        click('deleteEntry')
        checkGap('历史空态', '.tabs', '.empty', sectionGap)
        checkChildren('历史空态', '.empty')
        click('section', '黑名单')
        checkGap('黑名单空态', '.tabs', '.empty', sectionGap)
        click('nav', '1')
        search('麻婆豆腐')
        click('save', '麻婆豆腐')
        click('nav', '2')
        click('section', '清单')
        checkGap('有收藏时的清单', '.tabs', '.list-action', sectionGap)
        checkGap('清单抽选和列表', '.list-action', '.food-row', sectionGap)
        checkChildren('清单抽选', '.list-action', 'full')
        checkChildren('清单列表', '.food-row')
        checkChildren('清单列表操作组', '.food-row .food-row-actions')
        checkBlacklistButton('清单列表', '.food-row')
        checkActivityPhoto()
        if (rect('.food-row .mini').width > 96) failures.push(where + ' 清单移除按钮占用超出默认文案所需的空间')
        click('blacklistAdd', '麻婆豆腐')
        if (page.querySelector('.food-row, .list-action') || !page.querySelector('.activity-scroll .empty') ||
          !page.querySelector('[data-action="section"][data-value="清单"]').textContent.trim().endsWith(' 0')) {
          throw new Error('想吃清单中仍显示或计入拉黑的菜品')
        }
        click('section', '黑名单')
        click('blacklistRemove', '麻婆豆腐')
        click('section', '清单')
        click('openSavedResult')
        checkResult('清单抽菜', '.recommend-deck')
        await back('.list-action')
        if (!page.querySelector('.toast').hidden) failures.push(where + ' 上一页的提示遮挡当前内容')

        click('nav', '3')
        checkGap('我的设置分组', '.profile-card', '.settings', groupGap)
        if (page.querySelector('.profile-title').textContent.trim() !== '我的饭桌') throw new Error('我的卡片未显示新版文案')
        const avatarButton = page.querySelector('.profile-avatar-button')
        const profileBounds = rect('.profile-card')
        const avatarBounds = rect('.profile-avatar-button')
        const profileCopyBounds = rect('.profile-copy')
        const bannerBounds = rect('.profile-banner')
        const bannerImage = page.querySelector('.profile-banner-art')
        const beforeAvatar = page.querySelector('.profile-avatar').src
        const beforeProfileNote = page.querySelector('.profile-note').textContent
        await bannerImage.decode()
        if (avatarBounds.width < 44 || avatarBounds.height < 44 || avatarBounds.right >= profileCopyBounds.left ||
          profileCopyBounds.right > profileBounds.right || rect('.profile-banner-art').right > profileBounds.right) {
          failures.push(where + ' 我的横幅头像或文案被挤压')
        }
        if (!bannerBounds || bannerBounds.left < avatarBounds.right || bannerBounds.left >= profileCopyBounds.left ||
          Math.abs(profileBounds.right - bannerBounds.right - 1) > 0.5 ||
          Math.abs(profileBounds.height - bannerBounds.height - 2) > 0.5) {
          failures.push(where + ' 我的横幅未从头像右侧铺到卡片边缘')
        }
        avatarButton.focus()
        click('sheet', 'profileAvatar')
        checkSheet('我的 · 选择头像形象')
        checkChildren('我的头像形象选项', '.profile-avatar-options')
        await Promise.all([...page.querySelectorAll('.profile-avatar-choice')].map(image => image.decode()))
        const choice = page.querySelector('.profile-avatar-option[aria-pressed="false"]')
        if (!choice || page.querySelectorAll('.profile-avatar-option[aria-pressed="true"]').length !== 1) {
          throw new Error('头像选择未显示当前形象和可替换形象')
        }
        click('selectProfileAvatar', choice.dataset.value)
        if (page.querySelector('.dialog') || page.querySelector('.profile-avatar').src === beforeAvatar ||
          page.querySelector('.profile-note').textContent !== beforeProfileNote || !page.activeElement.matches('.profile-avatar-button')) {
          throw new Error('头像选择后未更新横幅、保留忌口提示或还原焦点')
        }
        checkChildren('我的设置行', '.settings', 'full')
        checkChildren('我的设置行内容', '.settings .setting-row')
        if (rect('.settings [data-action="wechatLogin"]').height < 44) failures.push(where + ' 微信登录按钮的点击区域不足')
        // 离线预览不登录，直接打开同一份表单模板验证布局。
        const wechatProfileButton = page.querySelector('.profile-avatar-button')
        wechatProfileButton.dataset.value = 'wechatProfile'
        wechatProfileButton.click()
        checkSheet('我的 · 微信资料')
        checkGap('微信资料头像和昵称', '.wechat-profile-avatar', '.wechat-profile-name', sectionGap)
        checkGap('微信资料昵称和保存', '.wechat-profile-name', '.wechat-profile-save', sectionGap)
        const avatarPreview = rect('.wechat-profile-avatar img')
        const avatarCaption = rect('.wechat-profile-avatar .action-label')
        const nicknameField = page.querySelector('.wechat-profile-input')
        if (!avatarPreview || !avatarCaption || avatarPreview.right > avatarCaption.left ||
          Math.abs((avatarPreview.top + avatarPreview.bottom) - (avatarCaption.top + avatarCaption.bottom)) > 2 ||
          rect('.wechat-profile-avatar').height < 44 || rect('.wechat-profile-input').height < 44 ||
          nicknameField.getAttribute('type') !== 'nickname' || nicknameField.maxLength !== 32 ||
          page.querySelector('.wechat-profile-avatar').getAttribute('open-type') !== 'chooseAvatar') {
          failures.push(where + ' 微信资料头像或昵称控件的布局不正确')
        }
        click('close')
        checkChildren('公共底栏', '.nav')
        if (page.querySelector('.setting-row[data-value="like"]')) throw new Error('我的仍显示喜欢入口')
        for (const name of ['exclude', 'about']) {
          click('sheet', name)
          checkSheet('我的 · ' + name)
          if (name === 'exclude') {
            checkChildren('我的忌口分组', '.sheet-scroll .chips', 'start')
            checkChipLabels('我的忌口', '.sheet-scroll .chip')
            click('exclude', '蒜')
            const input = page.querySelector('.custom-restriction-input')
            if (!input || input.maxLength !== 24) throw new Error('自定义忌口缺少食材输入框或长度限制')
            const chooseCategory = (selector, label) => {
              const picker = page.querySelector(selector + ' .preview-picker')
              const option = [...picker.options].find(item => item.textContent === label)
              if (!option) throw new Error('缺少忌口分类 ' + label)
              picker.value = option.value
              picker.dispatchEvent(new Event('change', { bubbles: true }))
            }
            if (!page.querySelector('.custom-restriction-category .preview-picker').selectedOptions[0].textContent.includes('其他')) {
              throw new Error('自定义忌口未默认使用其他分类')
            }
            const longName = 'W'.repeat(24)
            input.focus()
            input.value = longName
            input.dispatchEvent(new Event('input', { bubbles: true }))
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
            const remove = page.querySelector('[data-action="removeCustomRestriction"]')
            const remaining = page.querySelector('.custom-restriction-input')
            if (remove?.dataset.value !== longName || remaining.value || page.activeElement !== remaining) {
              throw new Error('键盘添加自定义忌口后没有清空输入框或保留焦点')
            }
            checkChildren('自定义忌口输入和添加', '.custom-restriction-entry')
            checkChildren('自定义忌口列表', '.custom-restriction-list', 'start')
            checkChildren('自定义忌口长名称', '.custom-restriction-chip')
            checkChildren('自定义忌口分类选择', '.custom-restriction-category-label')
            checkSheet('我的 · 自定义忌口')
            click('removeCustomRestriction', longName)
            if (page.querySelector('.custom-restriction-list')) throw new Error('移除后仍显示自定义忌口')
            const nextInput = page.querySelector('.custom-restriction-input')
            nextInput.value = '花椒'
            nextInput.dispatchEvent(new Event('input', { bubbles: true }))
            chooseCategory('.custom-restriction-category', '蔬菜与香辛料')
            if (page.querySelector('.custom-restriction-input').value !== '花椒') throw new Error('选择分类后丢失已输入的食材名称')
            click('addCustomRestriction')
            const assigned = key => page.querySelector('[data-restriction-category="' + key + '"] [data-action="removeCustomRestriction"][data-value="花椒"]')
            if (!assigned('vegetables')) throw new Error('自定义忌口未显示在所选分类')
            chooseCategory('.custom-restriction-move', '其他')
            if (!assigned('other') || assigned('vegetables')) {
              throw new Error('变更分类后未移动到其他组')
            }
            click('close')
            click('sheet', 'exclude')
            if (!assigned('other')) throw new Error('重新打开忌口设置时丢失自定义项分类')
            click('removeCustomRestriction', '花椒')
          }
          if (name === 'about') {
            checkChildren('关于页各区块', '.about-content', 'full')
            checkChildren('关于页联系邮箱', '.about-contact')
            const about = page.querySelector('.about-content').textContent
            for (const text of ['河为灰', '个人开发者', '1181354012@qq.com', '免责声明', '菜谱与配图', '过敏与忌口', '外卖与附近商家', '本机数据']) {
              if (!about.includes(text)) failures.push(where + ' 关于页缺少' + text)
            }
            let copied
            const navigator = frame.contentWindow.navigator
            Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
              writeText: async text => { copied = text }
            } })
            click('copyContact')
            await Promise.resolve()
            if (copied !== '1181354012@qq.com' || !page.querySelector('.toast').textContent.includes('邮箱已复制')) {
              failures.push(where + ' 邮箱复制或提示失败')
            }
            delete navigator.clipboard
            click('sheet', 'confirm')
            checkSheet('我的 · 清除本机数据确认')
          }
          click('close')
        }
        click('nav', '2')
        click('section', '清单')
        click('detail', '麻婆豆腐')
        click('recipe', '麻婆豆腐')
        const garlic = page.querySelector('[data-action="prepCheck"][data-value="garlic"]')
        if (!garlic?.disabled || !garlic.querySelector('.prep-restriction')?.textContent.includes('蒜')) {
          throw new Error('忌口后无法查看菜谱或缺少对应食材标识')
        }
        click('blacklistAdd', '麻婆豆腐')
        if (!page.querySelector('.recipe-blacklist[data-action="blacklistRemove"]') ||
          !page.querySelector('.dish-page-hero .warn')?.textContent.includes('黑名单')) {
          throw new Error('从菜谱加入黑名单后没有显示当前状态')
        }
        await back('.dish-page-title', 'backRecipe')
        await back('.list-pane', 'backDetail')
        click('section', '黑名单')
        checkGap('黑名单列表', '.tabs', '.food-row', sectionGap)
        checkChildren('黑名单列表', '.food-row')
        checkActivityPhoto()
        click('blacklistRemove', '麻婆豆腐')
        checkGap('移除后的黑名单空态', '.tabs', '.empty', sectionGap)

        click('nav', '3')
        click('sheet', 'avatars')
        checkSheet('我的 · 头像')
        checkChildren('头像卡片', '.avatar-grid')
        const avatarGrid = frame.contentWindow.getComputedStyle(page.querySelector('.avatar-grid'))
        if (avatarGrid.gridTemplateColumns.split(' ').length !== (wideType ? 3 : 2) ||
          fontSize('.avatar-group-title') !== (width <= 355 ? 13 : wideType ? 15 : 14) ||
          rect('.avatar-action').height < 44 - 0.5) failures.push(where + ' 头像网格、分组字号或点击区未适配屏幕')
        const avatarButtons = [...page.querySelectorAll('.avatar-action[data-action="saveAvatar"]')]
        if (avatarButtons.map(button => button.dataset.value).join(',') !== '04,05,06,07,08,09,12,13,14,15,16,17') {
          throw new Error('头像选图或顺序错误')
        }
        if ([...page.querySelectorAll('.avatar-picture')].some(image => !image.src.startsWith('data:image/jpeg;base64,'))) {
          throw new Error('离线头像未内嵌')
        }
        let downloaded
        const anchors = frame.contentWindow.HTMLAnchorElement.prototype
        const clickLink = anchors.click
        anchors.click = function () { downloaded = { filename: this.download, url: this.href } }
        try { click('saveAvatar', '17') } finally { anchors.click = clickLink }
        if (downloaded?.filename !== '点饼点酱-17.jpg' || downloaded.url !== page.querySelectorAll('.avatar-picture')[11].src) {
          throw new Error('头像下载未使用所选图片')
        }
        click('close')
      } catch (error) {
        failures.push(width + 'px ' + theme + ' ' + error.message)
      } finally {
        frame.remove()
      }
    }
  }
  const custom = {
    text: { homeTitle: '今天这一顿想找一种什么样的味道呢', homeRandom: '按我选的条件随机挑一道',
      navLibrary: '浏览全部家常菜品', homeConfirm: '看看有哪些菜', libraryPlaceholder: '试试搜番茄和鸡蛋',
      libraryFilter: '按口味与菜系筛选菜品',
      detailConsider: '把这道菜加入今天这一顿的候选',
      platformMeituan: '美团外卖与附近商家',
      deliverySearch: '打开搜索看看有没有这道菜',
      prepPendingFilter: '只看还没有确认准备好的食材和厨具' },
    tastes: { 辣: '想吃有一点点辣' }, types: { 饭类: '米饭与盖饭主食' }
  }
  const frame = document.createElement('iframe')
  frame.style.cssText = 'display:block;border:0;width:320px;height:568px'
  const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }))
  frame.srcdoc = demoPreview.replace('yk-easy-choose.preview.v1', 'layout-custom-copy')
    .replace('const media=matchMedia(', 'model.setUiConfig(' + JSON.stringify(custom) + ');\nconst media=matchMedia(')
  document.body.append(frame)
  await loaded
  const configured = frame.contentDocument
  const checkActionText = selector => {
    const button = configured.querySelector(selector)
    const label = button?.querySelector('.action-label')
    if (!label) throw new Error('缺少长文案按钮 ' + selector)
    const bounds = button.getBoundingClientRect()
    const range = configured.createRange()
    range.selectNodeContents(label)
    const lines = [...range.getClientRects()]
    if (!lines.length || lines.some(line => line.left < bounds.left - 0.5 || line.right > bounds.right + 0.5 ||
      line.top < bounds.top - 0.5 || line.bottom > bounds.bottom + 0.5)) failures.push('窄屏长按钮文案被裁切 ' + selector)
  }
  for (const [selector, value] of [
    ['.taste-heading', custom.text.homeTitle], ['.random-link', custom.text.homeRandom],
    ['[data-action="recommendTaste"][data-value="辣"]', custom.tastes.辣],
    ['.category[data-value="饭类"] .category-label', custom.types.饭类],
    ['.taste-confirm', custom.text.homeConfirm], ['.nav-link[data-value="1"] .nav-label', custom.text.navLibrary]
  ]) {
    if (configured.querySelector(selector)?.textContent.trim() !== value) failures.push('自定义文案未渲染 ' + selector)
  }
  const card = configured.querySelector('.taste-entry').getBoundingClientRect()
  const random = configured.querySelector('.random-link').getBoundingClientRect()
  const title = configured.querySelector('.taste-copy').getBoundingClientRect()
  const nav = configured.querySelector('.nav-link[data-value="1"]')
  const navLabel = nav.querySelector('.nav-label').getBoundingClientRect()
  if (configured.documentElement.scrollWidth > 320 || title.right > random.left || random.right > card.right ||
      navLabel.width > nav.getBoundingClientRect().width) failures.push('窄屏长文案挤压了首页或底栏')
  nav.click()
  if (configured.querySelector('.search')?.placeholder !== custom.text.libraryPlaceholder) failures.push('菜品库未使用配置的搜索提示')
  const longFilter = configured.querySelector('.library-filter-tool')
  const longToolbar = configured.querySelector('.library-toolbar')
  if (longFilter.getAttribute('aria-label') !== custom.text.libraryFilter || longFilter.offsetWidth > 84 ||
      longToolbar.offsetHeight > 56 || longToolbar.scrollWidth > longToolbar.clientWidth ||
      configured.querySelector('.search').offsetWidth < 65) failures.push('筛选长文案挤压了窄屏工具栏')
  configured.querySelector('[data-action="detail"][data-value="番茄鸡蛋盖饭"]').click()
  checkActionText('.dish-page [data-action="openDishResult"]')
  configured.querySelector('.dish-page [data-action="delivery"]').click()
  checkActionText('.delivery-platforms [data-value="meituan"]')
  checkActionText('.delivery-search')
  const backToDish = new Promise(resolve => frame.contentWindow.addEventListener('popstate', resolve, { once: true }))
  configured.querySelector('[data-action="backDelivery"]').click()
  await backToDish
  configured.querySelector('[data-action="recipe"]').click()
  checkActionText('.prep-filter')
  const ingredient = id => configured.querySelector('[data-action="prepCheck"][data-value="' + id + '"]')
  const grams = id => ingredient(id).querySelector('.recipe-amount').textContent.trim()
  if (grams('egg') !== '150 克（约 3 个）') failures.push('鸡蛋用量缺少约数')
  if (grams('tomato') !== '360 克（约 3 个）') failures.push('番茄用量缺少约数')
  configured.querySelector('[data-action="prepServings"][data-value="-1"]').click()
  if (grams('egg') !== '75 克（约 1 个半）') failures.push('鸡蛋约数未随人份换算')
  if (grams('tomato') !== '180 克（约 1 个半）') failures.push('番茄约数未随人份换算')
  for (const id of ['egg', 'tomato']) {
    const row = ingredient(id)
    const label = row.querySelector('.recipe-amount').getBoundingClientRect()
    if (row.scrollWidth > row.clientWidth + 1 || label.right > row.getBoundingClientRect().right + 1) {
      failures.push('窄屏食材约数挤压了备料清单 ' + id)
    }
  }
  if (configured.documentElement.scrollWidth > 320) failures.push('窄屏备料清单导致页面横向滚动')

  const loadedActivity = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }))
  frame.srcdoc = layoutPreview.replace('yk-easy-choose.preview.v1', 'layout-long-history')
    .replace('const media=matchMedia(', `model.state.history=Array.from({length:45}, (_,i)=>({id:'麻婆豆腐',key:'meal-'+i,time:Date.now()}));
const media=matchMedia(`)
  await loadedActivity
  const activity = frame.contentDocument
  activity.querySelector('[data-action="nav"][data-value="2"]').click()
  activity.querySelector('[data-action="section"][data-value="历史"]').click()
  const historyScroll = activity.querySelector('.activity-scroll')
  const firstHistoryRow = historyScroll.querySelector('.food-row')
  const tabsTop = activity.querySelector('.tabs').getBoundingClientRect().top
  if (historyScroll.querySelectorAll('.food-row').length !== 36) failures.push('历史列表首批展示数量错误')
  historyScroll.scrollTop = historyScroll.scrollHeight
  historyScroll.dispatchEvent(new frame.contentWindow.Event('scroll'))
  if (historyScroll.querySelectorAll('.food-row').length !== 45 || historyScroll.querySelector('.food-row') !== firstHistoryRow ||
    historyScroll.scrollTop <= 0 || activity.querySelector('.tabs').getBoundingClientRect().top !== tabsTop) {
    failures.push('历史列表触底未追加、滚动位置丢失或切换栏移动')
  }
  activity.querySelector('[data-action="section"][data-value="清单"]').click()
  activity.querySelector('[data-action="section"][data-value="历史"]').click()
  if (activity.querySelector('.activity-scroll').scrollTop !== 0) failures.push('切换历史分组后未回到列表顶部')
  const secondHistoryBan = activity.querySelectorAll('.activity-scroll [data-action="blacklistAdd"]')[1]
  if (!secondHistoryBan) throw new Error('历史记录缺少拉黑入口')
  secondHistoryBan.focus()
  secondHistoryBan.click()
  if (activity.querySelector('.activity-scroll .food-row') ||
    activity.activeElement !== activity.querySelector('.activity-scroll')) {
    failures.push('拉黑后未隐藏同一道菜的全部历史记录或丢失列表焦点')
  }
  const clickActivity = selector => activity.querySelector(selector).click()
  clickActivity('[data-action="section"][data-value="黑名单"]')
  clickActivity('[data-action="blacklistRemove"][data-value="麻婆豆腐"]')
  clickActivity('[data-action="section"][data-value="历史"]')
  if (activity.querySelectorAll('.activity-scroll .food-row').length !== 36) {
    failures.push('解除拉黑后未恢复历史记录的正常分页')
  }
  clickActivity('[data-action="nav"][data-value="1"]')
  const libraryDish = '.library-results [data-action="detail"][data-value="麻婆豆腐"]'
  for (const layout of ['列表', '大卡片']) {
    if (layout === '大卡片') clickActivity('[data-action="libraryToggleLayout"]')
    const searchBox = activity.querySelector('.search')
    searchBox.value = '麻婆豆腐'
    searchBox.dispatchEvent(new frame.contentWindow.Event('input', { bubbles: true }))
    const button = activity.querySelector('.library-scroll [data-action="blacklistAdd"][data-value="麻婆豆腐"]')
    if (!button) throw new Error('菜品库' + layout + '缺少拉黑入口')
    button.focus()
    button.click()
    if (activity.querySelector(libraryDish) || activity.activeElement !== activity.querySelector('.library-scroll')) {
      failures.push('菜品库' + layout + '拉黑后未隐藏菜品或丢失焦点')
    }
    clickActivity('[data-action="nav"][data-value="2"]')
    clickActivity('[data-action="section"][data-value="黑名单"]')
    clickActivity('[data-action="blacklistRemove"][data-value="麻婆豆腐"]')
    clickActivity('[data-action="nav"][data-value="1"]')
    if (!activity.querySelector(libraryDish)) failures.push('移出黑名单后未恢复菜品库' + layout)
  }
  frame.remove()
  for (const [name, productionBuild, pathname] of [['生产构建', true, '/'], ['生产目录预览', false, '/prod/']]) {
    const productionFrame = document.createElement('iframe')
    productionFrame.style.cssText = 'display:block;border:0;width:390px;height:844px'
    const ready = new Promise(resolve => productionFrame.addEventListener('load', resolve, { once: true }))
    productionFrame.srcdoc = layoutPreview.replace('yk-easy-choose.preview.v1', 'layout-delivery-' + name)
      .replace('const productionBuild=false;', 'const productionBuild=' + productionBuild + ';')
      .replace('.test(location.pathname);', '.test(' + JSON.stringify(pathname) + ');')
    document.body.append(productionFrame)
    await ready
    const releasePage = productionFrame.contentDocument
    const releaseWindow = productionFrame.contentWindow
    const click = selector => releasePage.querySelector(selector).click()
    const checkReleaseNotice = (hash, source) => {
      const toast = releasePage.querySelector('.toast')
      if (toast.hidden || toast.textContent !== '外卖与附近商家暂未开放' ||
        releaseWindow.location.hash !== hash || releasePage.querySelector('.delivery-page, .delivery-confirm')) {
        failures.push(name + '的' + source + '未拦截外卖')
      }
    }
    click('[data-action="nav"][data-value="1"]')
    click('[data-action="detail"][data-value="番茄鸡蛋盖饭"]')
    const detail = releaseWindow.location.hash
    click('.dish-page [data-action="delivery"]')
    checkReleaseNotice(detail, '菜品详情')
    click('.dish-page [data-action="openDishResult"]')
    const result = releaseWindow.location.hash
    click('[data-action="delivery"]')
    checkReleaseNotice(result, '抽菜结果')
    click('[data-action="nearby"]')
    checkReleaseNotice(result, '附近商家')
    const route = new Promise(resolve => releaseWindow.addEventListener('hashchange', resolve, { once: true }))
    releaseWindow.location.hash = 'delivery/' + encodeURIComponent('番茄鸡蛋盖饭')
    await route
    checkReleaseNotice('', '旧外卖直达链接')
    productionFrame.remove()
  }
  document.querySelector('pre').textContent = JSON.stringify(failures)
}

test('小程序各路由在微信按钮默认样式、各主题及不同宽度下保持布局', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'easy-choose-layout-'))
  try {
    const preview = readFileSync(resolve(__dirname, '../preview/index.html'), 'utf8')
    // 版面场景使用基础菜品、横幅和头像。扩展目录图片由目录回归另外读取。
    const fixture = preview.replace(/^const images=(.+);$/m, (_, encoded) => {
      const images = Object.entries(JSON.parse(encoded))
        .filter(([url]) => existsSync(resolve(__dirname, '../miniprogram' + url)) ||
          existsSync(resolve(__dirname, '../data/app-media' + url)) ||
          (url.startsWith('/subpackages/avatars/assets/') &&
            existsSync(resolve(__dirname, '../data/app-media/avatars', url.split('/').at(-1)))))
      return 'const images=' + JSON.stringify(Object.fromEntries(images)) + ';'
    })
    const wrapper = join(scratch, 'layout.html')
    const embedded = JSON.stringify(fixture).replaceAll('<', '\\u003c')
    writeFileSync(wrapper, '<!doctype html><meta charset="utf-8"><pre>未运行</pre><script>' +
      'document.currentScript.remove();(' + checkLayouts + ')(' + embedded + ')' +
      '.catch(error => { document.querySelectorAll("iframe").forEach(frame => frame.remove()); ' +
      'document.querySelector("pre").textContent = JSON.stringify([String(error)]); });</script>')
    const rendered = execFileSync(chrome, [
      '--headless', '--disable-background-networking', '--no-first-run',
      '--user-data-dir=' + join(scratch, 'chrome'),
      '--virtual-time-budget=10000', '--dump-dom', pathToFileURL(wrapper).href
    ], { encoding: 'utf8', timeout: 25000, maxBuffer: 8 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
    const report = rendered.match(/<pre>([^<]+)<\/pre>/)?.[1]
    assert(report?.startsWith('['), '浏览器未完成版面检查')
    assert.deepEqual(JSON.parse(report), [])
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
})
