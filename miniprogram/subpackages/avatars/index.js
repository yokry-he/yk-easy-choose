const { resolveAppearance } = require('../../core/themes')
const { getChoiceModel, refreshCatalog } = require('../../native-catalog')
const { applyNativeAppearance } = require('../../native-appearance')
const { avatarGroups } = require('./catalog')

const avatars = avatarGroups.flatMap(group => group.items)
let nextFile = 0

function invoke(target, method, options = {}) {
  return new Promise((resolve, reject) => target[method]({ ...options, success: resolve, fail: reject }))
}

Page({
  data: { savingAvatar: '', avatarPermissionDenied: '' },

  onLoad() {
    this.model = getChoiceModel()
    this.setData({ avatarGroups })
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

  async saveAvatar(event) {
    const avatar = avatars.find(item => item.id === event.currentTarget.dataset.value)
    if (!avatar || this.data.savingAvatar) return
    this.setData({ savingAvatar: avatar.id, avatarPermissionDenied: '' })
    const filePath = `${wx.env.USER_DATA_PATH}/point-pancake-avatar-${Date.now()}-${++nextFile}-${avatar.id}.jpg`
    try {
      const files = wx.getFileSystemManager()
      // 相册接口读沙箱文件。每次使用独立的中转路径，避免返回页面时覆盖尚未保存的图片。
      const { data } = await invoke(files, 'readFile', { filePath: avatar.image })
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
