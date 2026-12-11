const { resolveAppearance } = require('../../core/themes')
const { getChoiceModel, refreshCatalog } = require('../../native-catalog')
const { applyNativeAppearance } = require('../../native-appearance')
const { avatarPhotoUrl } = require('../../native-media')
const { avatarGroups } = require('./catalog')

const nativeAvatarGroups = avatarGroups.map(group => ({
  ...group, items: group.items.map(item => ({ ...item, image: avatarPhotoUrl(item.id) }))
}))
const avatars = nativeAvatarGroups.reduce((items, group) => items.concat(group.items), [])
let nextFile = 0

function invoke(target, method, options = {}) {
  return new Promise((resolve, reject) => target[method]({ ...options, success: resolve, fail: reject }))
}

Page({
  data: { savingAvatar: '', avatarPermissionDenied: '' },

  onLoad() {
    this.model = getChoiceModel()
    this.setData({ avatarGroups: nativeAvatarGroups })
    this.onCatalogUpdated(this.model)
    this.setTheme(wx.getSystemInfoSync().theme)
  },

  onShow() {
    this.model = getChoiceModel()
    this.onCatalogUpdated(this.model)
    this.onThemeChange = ({ theme }) => this.setTheme(theme)
    wx.onThemeChange?.(this.onThemeChange)
    this.setTheme(wx.getSystemInfoSync().theme)
    refreshCatalog()
  },

  onCatalogUpdated(model) {
    this.copy = model.copy
    this.setData({ copy: this.copy, avatarSaveLabel: this.copy.avatarSave })
    wx.setNavigationBarTitle({ title: this.copy.avatarMenu })
  },

  onHide() {
    if (this.onThemeChange) wx.offThemeChange?.(this.onThemeChange)
    this.onThemeChange = null
  },

  onUnload() {
    this.unloaded = true
    this.onHide()
  },

  setTheme(systemTheme) {
    const appearance = resolveAppearance(this.model.state.theme, systemTheme === 'dark')
    this.setData(appearance)
    applyNativeAppearance(wx, appearance)
  },

  avatarImageError({ currentTarget }) {
    const { group, index, source } = currentTarget.dataset
    const fallback = '/assets/user-round-ink.png'
    if (source !== fallback && this.data.avatarGroups[group]?.items[index]?.image === source) {
      this.setData({ [`avatarGroups[${group}].items[${index}].image`]: fallback })
    }
  },

  async saveAvatar(event) {
    const avatar = avatars.find(item => item.id === event.currentTarget.dataset.value)
    if (!avatar || this.data.savingAvatar) return
    this.setData({ savingAvatar: avatar.id, avatarPermissionDenied: '' })
    const filePath = `${wx.env.USER_DATA_PATH}/point-pancake-avatar-${Date.now()}-${++nextFile}-${avatar.id}.jpg`
    try {
      // 图片与登录接口共用 request 合法域名。相册接口仍从独立的沙箱文件读取。
      const { statusCode, data } = await invoke(wx, 'request', {
        url: avatar.image, responseType: 'arraybuffer', timeout: 8000
      })
      if (statusCode !== 200 || !data?.byteLength) throw new Error('头像暂时无法下载')
      const files = wx.getFileSystemManager()
      try {
        await invoke(files, 'writeFile', { filePath, data })
        try {
          await new Promise((resolve, reject) => wx.saveImageToPhotosAlbum({ filePath, success: resolve, fail: reject }))
        } catch (error) {
          const settings = await invoke(wx, 'getSetting').catch(() => null)
          if (settings?.authSetting?.['scope.writePhotosAlbum'] !== false) throw error
          if (!this.unloaded) this.setData({ avatarPermissionDenied: avatar.id })
          return
        }
      } finally {
        await invoke(files, 'unlink', { filePath }).catch(error => {
          if (!/no such file|not exist/i.test(error?.errMsg ?? '')) console.warn('头像中转文件清理失败', avatar.id)
        })
      }
      if (!this.unloaded) wx.showToast({ title: this.copy.avatarSaved, icon: 'success' })
    } catch {
      if (!this.unloaded) wx.showToast({ title: this.copy.avatarSaveFailed, icon: 'none' })
    } finally {
      if (!this.unloaded) this.setData({ savingAvatar: '' })
    }
  },

  openAlbumSettings() {
    wx.openSetting({
      success: ({ authSetting }) => {
        if (authSetting['scope.writePhotosAlbum'] && !this.unloaded) this.setData({ avatarPermissionDenied: '' })
      },
      fail: () => wx.showToast({ title: this.copy.openFailed, icon: 'none' })
    })
  }
})
