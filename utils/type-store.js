const {
  normalizeStatuses,
  getAllTypes,
} = require('./checkin-types')

const STORAGE_KEY = 'checkin.types.v2'
const LEGACY_STORAGE_KEY = 'checkin.types.v1'
const LEGACY_BACKUP_KEY = 'checkin.types.v1.backup'
const TYPE_NAME_LIMIT = 20

function createTypeId() {
  return `type_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

function readStorage(key) {
  try {
    return wx.getStorageSync(key)
  } catch (error) {
    return undefined
  }
}

function writeStorage(types) {
  try {
    wx.setStorageSync(STORAGE_KEY, types)
    return true
  } catch (error) {
    if (typeof wx.showToast === 'function') {
      wx.showToast({
        title: '类型保存失败，请重试',
        icon: 'none',
      })
    }
    return false
  }
}

function normalizeCustomType(raw) {
  if (!raw || typeof raw !== 'object') {
    return null
  }
  const id = String(raw.id || raw.clientId || createTypeId())
  const now = Date.now()
  return {
    id,
    clientId: String(raw.clientId || id),
    name: typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim().slice(0, TYPE_NAME_LIMIT)
      : '自定义',
    icon: typeof raw.icon === 'string' && raw.icon ? raw.icon.slice(0, 4) : '📌',
    color: typeof raw.color === 'string' && raw.color ? raw.color : '#D08B43',
    builtin: false,
    quickEnabled: true,
    sortOrder: Number.isFinite(Number(raw.sortOrder)) ? Number(raw.sortOrder) : 200,
    statuses: normalizeStatuses(raw.statuses),
    deletedAt: Math.max(0, Number(raw.deletedAt) || 0),
    createdAt: Number(raw.createdAt) || now,
    updatedAt: Number(raw.updatedAt) || now,
    syncState: raw.syncState === 'synced' ? 'synced' : 'pending',
    syncedAt: Math.max(0, Number(raw.syncedAt) || 0),
    serverId: typeof raw.serverId === 'string' ? raw.serverId : '',
    version: Math.max(0, Number(raw.version) || 0),
  }
}

function normalizeList(list) {
  const used = {}
  return list
    .map(normalizeCustomType)
    .filter((type) => {
      if (!type) {
        return false
      }
      if (used[type.id]) {
        type.id = createTypeId()
        type.clientId = type.id
      }
      used[type.id] = true
      return true
    })
}

function loadAllCustomTypes() {
  const current = readStorage(STORAGE_KEY)
  if (Array.isArray(current)) {
    return normalizeList(current)
  }

  const legacy = readStorage(LEGACY_STORAGE_KEY)
  if (!Array.isArray(legacy)) {
    return []
  }
  try {
    wx.setStorageSync(LEGACY_BACKUP_KEY, legacy)
  } catch (error) {
    // 备份失败不阻塞迁移。
  }
  const migrated = normalizeList(legacy)
  writeStorage(migrated)
  return migrated
}

function loadCustomTypes() {
  return loadAllCustomTypes().filter((type) => !type.deletedAt)
}

function getCustomTypeById(id) {
  return loadAllCustomTypes().find((type) => type.id === id) || null
}

function saveCustomType(input) {
  const types = loadAllCustomTypes()
  const now = Date.now()
  const existingIndex = input && input.id
    ? types.findIndex((type) => type.id === input.id)
    : -1
  const existing = existingIndex >= 0 ? types[existingIndex] : null
  const id = existing ? existing.id : createTypeId()
  const type = normalizeCustomType(Object.assign({}, existing || {}, input, {
    id,
    clientId: existing ? existing.clientId : id,
    builtin: false,
    quickEnabled: true,
    createdAt: existing ? existing.createdAt : now,
    updatedAt: Math.max(now, existing ? existing.updatedAt + 1 : now),
    deletedAt: 0,
    syncState: 'pending',
    syncedAt: 0,
  }))
  if (!type) {
    return null
  }
  const duplicateName = getAllTypes(types).some((item) => (
    item
    && item.id !== (existing ? existing.id : '')
    && String(item.name || '').trim().toLowerCase() === type.name.toLowerCase()
  ))
  if (duplicateName) {
    return null
  }
  if (existingIndex >= 0) {
    types[existingIndex] = type
  } else {
    types.push(type)
  }
  return writeStorage(types) ? type : null
}

function deleteCustomType(id) {
  const types = loadAllCustomTypes()
  const index = types.findIndex((type) => type.id === id)
  if (index < 0) {
    return false
  }
  types[index] = Object.assign({}, types[index], {
    deletedAt: Date.now(),
    updatedAt: Math.max(Date.now(), types[index].updatedAt + 1),
    syncState: 'pending',
    syncedAt: 0,
  })
  return writeStorage(types)
}

function getPendingTypes() {
  return loadAllCustomTypes().filter((type) => type.syncState !== 'synced')
}

function markTypeSynced(typeId, serverId, version, uploadedUpdatedAt) {
  const types = loadAllCustomTypes()
  const index = types.findIndex((type) => type.id === typeId)
  if (index < 0) {
    return false
  }
  const type = types[index]
  if (uploadedUpdatedAt && type.updatedAt !== Number(uploadedUpdatedAt)) {
    return false
  }
  type.serverId = serverId || type.serverId
  type.version = Number(version) || type.version
  type.syncState = 'synced'
  type.syncedAt = Date.now()
  return writeStorage(types)
}

function mergeCloudTypes(cloudTypes) {
  if (!Array.isArray(cloudTypes) || !cloudTypes.length) {
    return 0
  }
  const types = loadAllCustomTypes()
  const indexById = {}
  types.forEach((type, index) => {
    indexById[type.id] = index
  })
  let changed = 0

  cloudTypes.forEach((cloud) => {
    if (!cloud || !cloud.clientId) {
      return
    }
    const clientId = String(cloud.clientId)
    const localIndex = indexById[clientId]
    const cloudUpdatedAt = Math.max(0, Number(cloud.clientUpdatedAt) || 0)
    if (localIndex === undefined) {
      if (cloud.deletedAt) {
        return
      }
      const type = normalizeCustomType({
        id: clientId,
        clientId,
        name: cloud.name,
        icon: cloud.icon,
        color: cloud.color,
        statuses: cloud.statuses,
        sortOrder: cloud.sortOrder,
        deletedAt: cloud.deletedAt,
        createdAt: cloud.clientCreatedAt,
        updatedAt: cloudUpdatedAt,
        syncState: 'synced',
        syncedAt: Date.now(),
        serverId: cloud._id,
        version: cloud.version,
      })
      if (type) {
        types.push(type)
        indexById[clientId] = types.length - 1
        changed += 1
      }
      return
    }

    const local = types[localIndex]
    if (local.syncState !== 'synced') {
      return
    }
    if (cloudUpdatedAt && cloudUpdatedAt < local.updatedAt) {
      return
    }
    const merged = normalizeCustomType(Object.assign({}, local, {
      name: cloud.name || local.name,
      icon: cloud.icon || local.icon,
      color: cloud.color || local.color,
      statuses: cloud.statuses || local.statuses,
      sortOrder: cloud.sortOrder,
      deletedAt: Math.max(0, Number(cloud.deletedAt) || 0),
      updatedAt: cloudUpdatedAt || local.updatedAt,
      syncState: 'synced',
      syncedAt: Date.now(),
      serverId: cloud._id || local.serverId,
      version: Number(cloud.version) || local.version,
    }))
    if (merged) {
      types[localIndex] = merged
      changed += 1
    }
  })

  if (changed > 0) {
    writeStorage(types)
  }
  return changed
}

module.exports = {
  STORAGE_KEY,
  LEGACY_STORAGE_KEY,
  LEGACY_BACKUP_KEY,
  TYPE_NAME_LIMIT,
  loadAllCustomTypes,
  loadCustomTypes,
  getCustomTypeById,
  saveCustomType,
  deleteCustomType,
  getPendingTypes,
  markTypeSynced,
  mergeCloudTypes,
}
