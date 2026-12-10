const INDEX_KEY = 'easy-choose-catalog-v1'
const CHUNK_SIZE = 200000
const MAX_CHUNKS = 12

function chunkKey(slot, index) {
  return INDEX_KEY + ':' + slot + ':' + index
}

function isIndex(index) {
  return (index?.slot === 'a' || index?.slot === 'b') &&
    Number.isInteger(index.count) && index.count > 0 && index.count <= MAX_CHUNKS
}

function readCachedCatalog(storage, url) {
  try {
    const index = storage.getStorageSync(INDEX_KEY)
    if (index?.url !== url) return undefined
    if (!isIndex(index)) return index.catalog
    const chunks = []
    for (let i = 0; i < index.count; i++) {
      const chunk = storage.getStorageSync(chunkKey(index.slot, i))
      if (typeof chunk !== 'string' || !chunk) return undefined
      chunks.push(chunk)
    }
    return JSON.parse(chunks.join(''))
  } catch {
    return undefined
  }
}

function writeCachedCatalog(storage, url, catalog) {
  const encoded = JSON.stringify(catalog)
  const count = Math.ceil(encoded.length / CHUNK_SIZE)
  if (count > MAX_CHUNKS) throw new RangeError('菜库超过本机缓存容量')

  // 每项低于微信单项缓存上限。所有分块写完后才切换索引，
  // 因此中断或空间不足时仍可读到旧版。
  const previous = storage.getStorageSync(INDEX_KEY)
  const slot = previous?.slot === 'a' ? 'b' : 'a'
  try {
    for (let i = 0; i < count; i++) {
      storage.setStorageSync(chunkKey(slot, i), encoded.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE))
    }
    storage.setStorageSync(INDEX_KEY, { url, slot, count })
  } catch (error) {
    clearChunks(storage, slot, count)
    throw error
  }
  if (isIndex(previous)) clearChunks(storage, previous.slot, previous.count)
}

function clearChunks(storage, slot, count) {
  try {
    for (let i = 0; i < count; i++) storage.removeStorageSync(chunkKey(slot, i))
  } catch { /* 分块索引已确定，清理失败时仍可正常读取。 */ }
}

module.exports = { readCachedCatalog, writeCachedCatalog }
