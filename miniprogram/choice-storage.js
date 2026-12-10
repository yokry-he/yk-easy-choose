const CHOICE_STORAGE_KEY = 'easy-choose-prototype-v1'

function readStorage(api, key) {
  try { return api.getStorageSync(key) || undefined } catch { return undefined }
}

module.exports = { CHOICE_STORAGE_KEY, readStorage }
