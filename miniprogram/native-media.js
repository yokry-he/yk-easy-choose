const mediaRoot = 'https://yokry.com/app-media/v1'
const remotePhoto = /^\/assets\/((?:dish-[a-z0-9-]+|home-banner-(?:feast|flavors|prep|saved)|(?:suanlafen|mapo-tofu|twice-cooked-pork)-cover|taste-table)\.jpg)$/

function dishPhotoUrl(source) {
  const match = remotePhoto.exec(source)
  return match ? mediaRoot + '/assets/' + match[1] : source
}

function avatarPhotoUrl(id) {
  return mediaRoot + '/avatars/' + id + '.jpg'
}

module.exports = { dishPhotoUrl, avatarPhotoUrl }
