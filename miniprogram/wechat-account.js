const { readStorage } = require('./choice-storage')

const TOKEN_PATTERN = /^[a-z0-9]{32}$/

function createWechatAccount(api, accountUrl) {
  // 同一 AppID 的普通目录和生产目录使用不同的会话存储键。
  const storageKey = 'easy-choose.wechat-session.v1:' + accountUrl
  const stored = readStorage(api, storageKey)
  let token = typeof stored === 'string' && TOKEN_PATTERN.test(stored) ? stored : ''
  let generation = 0
  let profile = {}

  function readProfile(value) {
    profile = {
      nickname: typeof value?.nickname === 'string' ? value.nickname : '',
      avatar: typeof value?.avatar === 'string' && value.avatar.startsWith('data:image/jpeg;base64,') ? value.avatar : ''
    }
  }

  function saveToken(value) {
    token = value
    if (!value) profile = {}
    try {
      if (value) api.setStorageSync(storageKey, value)
      else api.removeStorageSync(storageKey)
    } catch { /* 存储受限时仍可使用本次运行中的会话。 */ }
  }

  function request(path, method, data, bearer) {
    const header = { 'content-type': 'application/json' }
    if (bearer) header.Authorization = 'Bearer ' + bearer
    return new Promise((resolve, reject) => {
      api.request({
        url: accountUrl + path, method, data, header, timeout: 8000,
        success: resolve, fail: () => reject(new Error('network'))
      })
    })
  }

  return {
    get signedIn() { return Boolean(token) },
    get profile() { return profile },

    async refresh() {
      if (!token) return
      const checking = token
      const { statusCode, data } = await request('session/', 'GET', undefined, checking)
      if (token !== checking) return
      if (statusCode === 401) saveToken('')
      if (statusCode === 200 && data?.authenticated === true) readProfile(data.profile)
    },

    async signIn() {
      const attempt = generation
      if (api.requirePrivacyAuthorize) {
        await new Promise((resolve, reject) => {
          api.requirePrivacyAuthorize({ success: resolve, fail: () => reject(new Error('privacy')) })
        })
      }
      if (attempt !== generation) return
      const { code } = await new Promise((resolve, reject) => {
        api.login({ success: resolve, fail: () => reject(new Error('login')) })
      })
      if (attempt !== generation) return
      if (!code) throw new Error('login')

      const { statusCode, data } = await request('wechat/', 'POST', { code })
      if (statusCode === 404 || statusCode === 503) throw new Error('unavailable')
      if (statusCode === 429) throw new Error('rate')
      if (statusCode === 401) throw new Error('expired')
      if (statusCode !== 200 || typeof data?.token !== 'string' || !TOKEN_PATTERN.test(data.token)) throw new Error('login')
      if (attempt !== generation) {
        request('logout/', 'POST', undefined, data.token).catch(() => {})
        return
      }
      saveToken(data.token)
      readProfile(data.profile)
      return data.newUser === true || !profile.nickname
    },

    async saveProfile({ nickname, avatarPath }) {
      const saving = token
      if (!saving) throw new Error('session')
      const { statusCode, data } = avatarPath
        ? await new Promise((resolve, reject) => {
          api.uploadFile({
            url: accountUrl + 'profile/', name: 'avatar', filePath: avatarPath, formData: { nickname },
            header: { Authorization: 'Bearer ' + saving }, timeout: 8000,
            success(result) {
              let body
              try { body = JSON.parse(result.data) } catch { /* 代理错误页没有 JSON 正文。 */ }
              resolve({ statusCode: result.statusCode, data: body })
            },
            fail: () => reject(new Error('network'))
          })
        })
        : await request('profile/', 'POST', { nickname }, saving)
      if (token !== saving) return
      if (statusCode === 401) {
        saveToken('')
        throw new Error('session')
      }
      if (statusCode === 400) throw new Error(data?.error || 'invalid_profile')
      if (statusCode === 413) throw new Error('invalid_avatar')
      if (statusCode !== 200 || !data?.profile) throw new Error('profile')
      readProfile(data.profile)
    },

    async signOut() {
      if (!token) return
      const ending = token
      const { statusCode } = await request('logout/', 'POST', undefined, ending)
      if (statusCode !== 204) throw new Error('logout')
      if (token === ending) saveToken('')
    },

    clear() {
      generation++
      const ending = token
      saveToken('')
      if (ending) request('logout/', 'POST', undefined, ending).catch(() => {})
    }
  }
}

module.exports = { createWechatAccount }
