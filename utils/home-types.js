const STORAGE_KEY = 'checkin.typeOrder.v1'
const LEGACY_HOME_KEY = 'checkin.homeTypes.v1'
const DEFAULT_HOME_TYPE_IDS = ['sys_exercise', 'sys_mood', 'sys_diet']
const DEFAULT_TYPE_ORDER = [
  'sys_exercise',
  'sys_mood',
  'sys_diet',
  'sys_height',
  'sys_weight',
  'sys_period',
  'sys_allergy',
  'sys_sleep',
  'sys_haircut',
  'sys_bowel',
]
const HOME_TYPE_LIMIT = 3

function readStorage(key) {
  try {
    return wx.getStorageSync(key)
  } catch (error) {
    return []
  }
}

function normalizeTypeOrder(ids, types) {
  const available = {}
  ;(types || []).forEach((type) => {
    if (type && type.id) {
      available[type.id] = type
    }
  })

  const result = []
  const used = {}
  const add = (id) => {
    if (!id || used[id] || !available[id]) {
      return
    }
    used[id] = true
    result.push(id)
  }

  ;(Array.isArray(ids) ? ids : []).forEach(add)
  DEFAULT_TYPE_ORDER.forEach(add)
  ;(types || []).forEach((type) => add(type && type.id))
  return result
}

function getOrderedIds(types) {
  const stored = readStorage(STORAGE_KEY)
  const legacy = readStorage(LEGACY_HOME_KEY)
  const seed = Array.isArray(stored)
    ? stored
    : (Array.isArray(legacy) ? legacy : [])
  return normalizeTypeOrder(seed, types)
}

function getOrderedTypes(types) {
  const map = {}
  ;(types || []).forEach((type) => {
    map[type.id] = type
  })
  return getOrderedIds(types)
    .map((id) => map[id])
    .filter(Boolean)
}

function saveTypeOrder(ids) {
  const order = Array.isArray(ids) ? ids.slice() : []
  try {
    wx.setStorageSync(STORAGE_KEY, order)
    wx.setStorageSync(LEGACY_HOME_KEY, order.slice(0, HOME_TYPE_LIMIT))
    return true
  } catch (error) {
    return false
  }
}

function getHomeTypes(types) {
  return getOrderedTypes(types).slice(0, HOME_TYPE_LIMIT)
}

function loadHomeTypeIds(types) {
  return getHomeTypes(types).map((type) => type.id)
}

function saveHomeTypeIds(ids) {
  return saveTypeOrder(ids)
}

module.exports = {
  STORAGE_KEY,
  LEGACY_HOME_KEY,
  DEFAULT_HOME_TYPE_IDS,
  DEFAULT_TYPE_ORDER,
  HOME_TYPE_LIMIT,
  normalizeTypeOrder,
  getOrderedIds,
  getOrderedTypes,
  saveTypeOrder,
  getHomeTypes,
  loadHomeTypeIds,
  saveHomeTypeIds,
}
