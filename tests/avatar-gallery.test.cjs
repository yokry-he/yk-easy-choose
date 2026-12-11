const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { createRequire } = require('node:module')
const { existsSync, mkdtempSync, readFileSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { runInNewContext } = require('node:vm')
const { after, test } = require('node:test')

const root = join(__dirname, '../miniprogram')
const entry = join(root, 'subpackages/avatars/index.js')
const { CHOICE_STORAGE_KEY } = require(join(root, 'choice-storage.js'))
const compiled = mkdtempSync(join(tmpdir(), 'easy-choose-avatar-test-'))
after(() => rmSync(compiled, { recursive: true, force: true }))
execFileSync('tsc', [join(root, 'core/themes.ts'), '--module', 'commonjs', '--target', 'es2019', '--strict', '--outDir', compiled])
const themes = require(join(compiled, 'themes.js'))
const copy = {
  avatarMenu: '头像', avatarSave: '保存到相册', avatarSaved: '已保存到相册',
  avatarSaveFailed: '保存失败，请重试',
  avatarPermissionHint: '开启相册权限后，再点一次保存。', avatarOpenSettings: '去设置'
}

function setup(failure, { app = { choiceModel: { copy, state: { theme: 'system' } } }, stored } = {}) {
  assert(existsSync(entry), '头像页尚未注册')
  const calls = []
  const data = new ArrayBuffer(3)
  const fs = {
    writeFile({ filePath, data: bytes, success, fail }) {
      assert.equal(bytes, data)
      calls.push(['write', filePath])
      if (failure === 'write') fail({ errMsg: 'writeFile:fail' })
      else success()
    },
    unlink({ filePath, success }) { calls.push(['remove', filePath]); success() }
  }
  const navigation = []
  const wx = {
    env: { USER_DATA_PATH: 'wxfile://usr' },
    getSystemInfoSync: () => ({ theme: 'dark' }),
    getStorageSync: key => key === CHOICE_STORAGE_KEY ? stored : undefined,
    getFileSystemManager: () => fs,
    request({ url, responseType, success, fail }) {
      assert.equal(responseType, 'arraybuffer')
      calls.push(['request', url])
      if (failure === 'offline') fail({ errMsg: 'request:fail' })
      else success({ statusCode: failure === 'missing' ? 404 : 200, data })
    },
    setNavigationBarTitle() {},
    setNavigationBarColor: colors => navigation.push(colors),
    saveImageToPhotosAlbum({ filePath, success, fail }) {
      calls.push(['album', filePath])
      if (failure === 'denied' || failure === 'album') fail({ errMsg: 'saveImageToPhotosAlbum:fail' })
      else success()
    },
    getSetting({ success }) { success({ authSetting: { 'scope.writePhotosAlbum': failure !== 'denied' } }) },
    showToast({ title }) { calls.push(['toast', title]) },
    openSetting() { calls.push(['settings']) }
  }
  let page
  const requireHere = createRequire(entry)
  runInNewContext(readFileSync(entry, 'utf8'), {
    wx, Page: config => { page = config }, getApp: () => app,
    require: request => {
      if (request === '../../native-catalog') return {
        getChoiceModel: () => app.choiceModel ??= { copy, state: { theme: wx.getStorageSync(CHOICE_STORAGE_KEY)?.theme } },
        refreshCatalog: () => calls.push(['catalog'])
      }
      if (request === '../../core/themes') return themes
      return requireHere(request)
    }, console
  }, { filename: entry })
  page.setData = values => Object.assign(page.data, values)
  page.onLoad()
  return { page, calls, navigation, save: id => page.saveAvatar({ currentTarget: { dataset: { value: id } } }) }
}

test('头像分包直接打开和返回时使用当前主题及原生标题栏配色', () => {
  const app = {}
  const { page, navigation } = setup(undefined, { app, stored: { theme: 'night' } })
  assert.equal(page.data.themeClass, 'night dark')
  assert.match(page.data.themeStyle, /--bg:#181e32/)
  assert.deepEqual(navigation.at(-1), { frontColor: '#ffffff', backgroundColor: '#181e32' })
  app.choiceModel = { copy, state: { theme: 'celadon' } }
  page.onShow()
  assert.equal(page.data.themeClass, 'celadon')
  assert.deepEqual(navigation.at(-1), { frontColor: '#000000', backgroundColor: '#f1f6f1' })
})

test('直达头像分包加载共享目录并显示后台更新后的文案', () => {
  const { page, calls } = setup()
  page.onShow()
  assert(calls.some(call => call[0] === 'catalog'))
  page.onCatalogUpdated({ copy: { ...copy, avatarSave: '存下这张头像' } })
  assert.equal(page.data.avatarSaveLabel, '存下这张头像')
})

test('头像页保留已选图片，柔边与圆框头像各自成对展示', () => {
  const { page } = setup()
  const groups = page.data.avatarGroups.map(group => group.items.map(item => item.id))
  assert.deepEqual(groups, [['04', '05', '06', '07'], ['08', '09'], ['12', '13'], ['14', '15'], ['16', '17']])
  const config = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8'))
  assert(config.subPackages.some(item => item.root === 'subpackages/avatars' && item.pages.includes('index')))
  for (const { id, image } of page.data.avatarGroups.flatMap(group => group.items)) {
    assert.equal(image, 'https://yokry.com/app-media/v1/avatars/' + id + '.jpg')
    assert(existsSync(join(root, '../data/app-media/avatars', id + '.jpg')), image)
  }
})

test('保存精确的选中头像，成功后回收中转文件，忽略连续点击与未知编号', async () => {
  const { page, calls, save } = setup()
  await save('10')
  assert.deepEqual(calls, [])
  await Promise.all([save('12'), save('13')])
  assert.deepEqual(calls.map(([action]) => action), ['request', 'write', 'album', 'remove', 'toast'])
  assert.match(calls[0][1], /\/12\.jpg$/)
  assert.match(calls[2][1], /^wxfile:\/\/usr\//)
  assert.equal(calls[2][1], calls[3][1])
  assert.equal(calls[4][1], copy.avatarSaved)
  assert.equal(page.data.savingAvatar, '')
})

test('相册权限被拒绝后显示设置入口，去设置不会再次自动保存', async () => {
  const { page, calls, save } = setup('denied')
  await save('09')
  assert.equal(page.data.avatarPermissionDenied, '09')
  assert.deepEqual(calls.map(([action]) => action), ['request', 'write', 'album', 'remove'])
  page.openAlbumSettings()
  assert.equal(calls.at(-1)[0], 'settings')
  assert.equal(page.data.savingAvatar, '')
})

test('下载、写入中转文件或保存相册失败时释放保存状态，并提示可重试', async () => {
  for (const failure of ['offline', 'missing', 'write', 'album']) {
    const { page, calls, save } = setup(failure)
    await save('07')
    assert.equal(page.data.avatarPermissionDenied, '')
    assert.equal(page.data.savingAvatar, '')
    assert.deepEqual(calls.at(-1), ['toast', copy.avatarSaveFailed])
    if (failure === 'write') assert.deepEqual(calls.map(([action]) => action), ['request', 'write', 'remove', 'toast'])
    if (failure === 'offline' || failure === 'missing') assert.deepEqual(calls.map(([action]) => action), ['request', 'toast'])
  }
})
