const { isValidDate, formatDate, formatTime } = require('./date')

const STORAGE_KEY = 'checkin.records.v2'
const LEGACY_STORAGE_KEY = 'checkin.records.v1'
const LEGACY_POOP_V2_KEY = 'poop.records.v2'
const LEGACY_POOP_V1_KEY = 'poop.records.v1'
const LEGACY_BACKUP_KEY = 'checkin.records.v1.backup'
const NOTE_LIMIT = 60
const SYNC_STATES = ['pending', 'synced', 'failed']
const PHOTO_STATES = ['none', 'pending', 'uploaded', 'failed']
const STATUS_VALUES = ['smooth', 'normal', 'hard']
const TYPE_KEYS = {
  sys_exercise: { key: 'exercise', name: '运动', icon: '🏃', color: '#D08B43' },
  sys_mood: { key: 'mood', name: '心情', icon: '🌤️', color: '#C58A9A' },
  sys_diet: { key: 'diet', name: '饮食', icon: '🥗', color: '#B08A5A' },
  sys_height: { key: 'height', name: '身高', icon: '📏', color: '#6F8A63', valueUnit: 'cm' },
  sys_weight: { key: 'weight', name: '体重', icon: '⚖️', color: '#B08A5A', valueUnit: 'kg' },
  sys_period: { key: 'period', name: '大姨妈', icon: '🩸', color: '#C58A9A' },
  sys_allergy: { key: 'allergy', name: '过敏', icon: '🤧', color: '#B05C45' },
  sys_sleep: { key: 'sleep', name: '睡眠', icon: '😴', color: '#7C8FA8' },
  sys_haircut: { key: 'haircut', name: '理发', icon: '💈', color: '#7C8FA8' },
  sys_bowel: { key: 'bowel', name: '便便', icon: '💩', color: '#8C6A37' },
}

function readStorage(key) {
  try {
    return wx.getStorageSync(key)
  } catch (error) {
    return undefined
  }
}

function writeStorage(key, value) {
  try {
    wx.setStorageSync(key, value)
    return true
  } catch (error) {
    return false
  }
}

function createId() {
  return `r_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

function isValidTime(time) {
  if (!/^\d{2}:\d{2}$/.test(time || '')) {
    return false
  }
  const parts = time.split(':').map(Number)
  return parts[0] >= 0 && parts[0] < 24 && parts[1] >= 0 && parts[1] < 60
}

function getTypeMeta(typeId) {
  return TYPE_KEYS[typeId] || {
    key: 'custom',
    name: '记录',
    icon: '📌',
    color: '#D08B43',
  }
}

function normalizeRecord(raw) {
  if (!raw || typeof raw !== 'object') {
    return null
  }
  if (!isValidDate(raw.date) || !isValidTime(raw.time)) {
    return null
  }

  const typeId = typeof raw.typeId === 'string' && raw.typeId
    ? raw.typeId.slice(0, 64)
    : 'sys_bowel'
  const typeMeta = getTypeMeta(typeId)
  const status = STATUS_VALUES.indexOf(raw.status) > -1
    ? raw.status
    : (raw.data && STATUS_VALUES.indexOf(raw.data.status) > -1 ? raw.data.status : 'normal')
  const note = typeof raw.note === 'string' ? raw.note.slice(0, NOTE_LIMIT) : ''
  const photo = typeof raw.photo === 'string' ? raw.photo : ''
  const photoFileId = typeof raw.photoFileId === 'string' ? raw.photoFileId : ''
  const numericValue = Number(raw.value)
  const value = Number.isFinite(numericValue) && numericValue > 0
    ? Math.round(numericValue * 10) / 10
    : 0
  const valueUnit = typeof raw.valueUnit === 'string' && raw.valueUnit
    ? raw.valueUnit.slice(0, 8)
    : (typeMeta.valueUnit || '')
  const id = String(raw.id || raw.clientId || createId())
  const clientId = String(raw.clientId || id)
  const createdAt = Number(raw.createdAt) || Date.now()
  const updatedAt = Number(raw.updatedAt) || createdAt
  const deletedAt = Math.max(0, Number(raw.deletedAt) || 0)

  let photoStatus = raw.photoStatus
  if (photoFileId) {
    if (PHOTO_STATES.indexOf(photoStatus) < 0) {
      photoStatus = 'uploaded'
    }
  } else if (photo) {
    photoStatus = 'pending'
  } else {
    photoStatus = 'none'
  }

  let syncState = raw.syncState
  if (SYNC_STATES.indexOf(syncState) < 0) {
    syncState = 'pending'
  }

  return {
    id,
    clientId,
    typeId,
    typeKey: typeof raw.typeKey === 'string' && raw.typeKey ? raw.typeKey.slice(0, 32) : typeMeta.key,
    typeName: typeof raw.typeName === 'string' && raw.typeName ? raw.typeName.slice(0, 20) : typeMeta.name,
    typeIcon: typeof raw.typeIcon === 'string' && raw.typeIcon ? raw.typeIcon.slice(0, 4) : typeMeta.icon,
    typeColor: typeof raw.typeColor === 'string' && raw.typeColor ? raw.typeColor : typeMeta.color,
    date: raw.date,
    time: raw.time,
    status,
    value,
    valueUnit,
    note,
    photo,
    photoFileId,
    photoStatus,
    createdAt,
    updatedAt,
    deletedAt,
    syncState,
    syncedAt: Math.max(0, Number(raw.syncedAt) || 0),
    serverId: typeof raw.serverId === 'string' ? raw.serverId : '',
    version: Math.max(0, Number(raw.version) || 0),
  }
}

function normalizeList(list) {
  const usedIds = {}
  const usedClientIds = {}
  return list
    .map(normalizeRecord)
    .filter((record) => {
      if (!record) {
        return false
      }
      if (usedIds[record.id]) {
        record.id = createId()
        record.clientId = record.id
      }
      if (usedClientIds[record.clientId]) {
        record.clientId = createId()
      }
      usedIds[record.id] = true
      usedClientIds[record.clientId] = true
      return true
    })
}

function backupAndMigrate(key, backupKey) {
  const legacy = readStorage(key)
  if (!Array.isArray(legacy)) {
    return null
  }
  try {
    wx.setStorageSync(backupKey, legacy)
  } catch (error) {
    // 备份失败不阻塞迁移。
  }
  const migrated = normalizeList(legacy).map((record) => Object.assign({}, record, {
    syncState: 'pending',
    syncedAt: 0,
  }))
  writeStorage(STORAGE_KEY, migrated)
  return migrated
}

function migrateLegacy() {
  const candidates = [
    { key: LEGACY_STORAGE_KEY, backup: LEGACY_BACKUP_KEY },
    { key: LEGACY_POOP_V2_KEY, backup: 'poop.records.v2.backup' },
    { key: LEGACY_POOP_V1_KEY, backup: 'poop.records.v1.backup' },
  ]
  for (let index = 0; index < candidates.length; index += 1) {
    const migrated = backupAndMigrate(candidates[index].key, candidates[index].backup)
    if (migrated) {
      return migrated
    }
  }
  return []
}

function loadAllRecords() {
  const current = readStorage(STORAGE_KEY)
  if (Array.isArray(current)) {
    return normalizeList(current)
  }
  return migrateLegacy()
}

function persist(records, silent) {
  if (writeStorage(STORAGE_KEY, records)) {
    return true
  }
  if (!silent && typeof wx.showToast === 'function') {
    wx.showToast({
      title: '保存失败，请稍后重试',
      icon: 'none',
    })
  }
  return false
}

function addRecord(input) {
  const records = loadAllRecords()
  const now = Date.now()
  const id = createId()
  const record = normalizeRecord(Object.assign({}, input, {
    id,
    clientId: id,
    createdAt: now,
    updatedAt: now,
    deletedAt: 0,
    syncState: 'pending',
    syncedAt: 0,
    version: 0,
    serverId: '',
  }))
  if (!record) {
    return null
  }
  records.push(record)
  return persist(records) ? record : null
}

function updateRecord(id, patch) {
  const records = loadAllRecords()
  const index = records.findIndex((record) => record.id === id)
  if (index < 0 || records[index].deletedAt) {
    return null
  }
  const previous = records[index]
  const now = Date.now()
  const record = normalizeRecord(Object.assign({}, previous, patch, {
    id: previous.id,
    clientId: previous.clientId,
    createdAt: previous.createdAt,
    updatedAt: Math.max(now, previous.updatedAt + 1),
    deletedAt: 0,
    syncState: 'pending',
    syncedAt: 0,
  }))
  if (!record) {
    return null
  }

  const photoRemoved = Boolean(patch) && patch.photoRemoved === true
  const photoChanged = Boolean(patch)
    && Object.prototype.hasOwnProperty.call(patch, 'photo')
    && patch.photo !== previous.photo
  if (photoRemoved) {
    record.photo = ''
    record.photoStatus = 'none'
    record.photoFileId = ''
  } else if (photoChanged) {
    record.photoStatus = record.photo ? 'pending' : 'none'
    record.photoFileId = ''
  }

  records[index] = record
  return persist(records) ? record : null
}

function softDeleteRecord(id) {
  const records = loadAllRecords()
  const index = records.findIndex((record) => record.id === id)
  if (index < 0 || records[index].deletedAt) {
    return false
  }
  const now = Date.now()
  records[index] = Object.assign({}, records[index], {
    deletedAt: now,
    updatedAt: Math.max(now, records[index].updatedAt + 1),
    syncState: 'pending',
    syncedAt: 0,
    photoFileId: '',
    photoStatus: 'none',
  })
  return persist(records)
}

function getRecordById(id) {
  return loadAllRecords().find((record) => record.id === id) || null
}

function getRecordByClientId(clientId) {
  return loadAllRecords().find((record) => record.clientId === clientId) || null
}

function getPendingRecords() {
  return loadAllRecords().filter((record) => record.syncState !== 'synced')
}

function countPendingRecords() {
  return getPendingRecords().length
}

function getPendingPhotoRecords() {
  return loadAllRecords().filter((record) => (
    !record.deletedAt
    && record.photo
    && !record.photoFileId
    && record.photoStatus !== 'uploaded'
  ))
}

function markPhotoUploaded(clientId, fileID) {
  if (!fileID) {
    return false
  }
  const records = loadAllRecords()
  const index = records.findIndex((record) => record.clientId === clientId)
  if (index < 0 || records[index].deletedAt) {
    return false
  }
  const record = records[index]
  record.photoFileId = fileID
  record.photoStatus = 'uploaded'
  record.syncState = 'pending'
  record.syncedAt = 0
  record.updatedAt = Math.max(Date.now(), record.updatedAt + 1)
  return persist(records, true)
}

function markSynced(results, syncedAt) {
  if (!Array.isArray(results) || !results.length) {
    return 0
  }

  const resultMap = {}
  results.forEach((result) => {
    if (result && result.ok !== false && result.clientId) {
      resultMap[result.clientId] = result
    }
  })

  const records = loadAllRecords()
  const syncTime = Number(syncedAt) || Date.now()
  let changed = 0

  records.forEach((record) => {
    const result = resultMap[record.clientId]
    if (!result) {
      return
    }
    const uploadedUpdatedAt = Number(result.uploadedUpdatedAt)
    if (uploadedUpdatedAt > 0 && record.updatedAt !== uploadedUpdatedAt) {
      return
    }
    record.serverId = result.serverId || record.serverId
    record.version = Number(result.version) || record.version
    record.syncedAt = syncTime
    record.syncState = 'synced'
    changed += 1
  })

  if (changed > 0) {
    persist(records, true)
  }
  return changed
}

function mergeCloudRecords(cloudRecords) {
  if (!Array.isArray(cloudRecords) || !cloudRecords.length) {
    return 0
  }

  const records = loadAllRecords()
  const indexByClientId = {}
  records.forEach((record, index) => {
    indexByClientId[record.clientId] = index
  })

  let changed = 0

  cloudRecords.forEach((cloud) => {
    if (!cloud || !cloud.clientId) {
      return
    }
    const clientId = String(cloud.clientId)
    const localIndex = indexByClientId[clientId]
    const cloudUpdatedAt = Math.max(0, Number(cloud.clientUpdatedAt) || 0)
    const cloudDeletedAt = Math.max(0, Number(cloud.deletedAt) || 0)
    const version = Math.max(0, Number(cloud.version) || 0)

    if (localIndex === undefined) {
      if (cloudDeletedAt) {
        return
      }
      const merged = normalizeRecord({
        id: clientId,
        clientId,
        typeId: cloud.typeId || 'sys_bowel',
        typeKey: cloud.typeKey,
        typeName: cloud.typeName,
        typeIcon: cloud.typeIcon,
        typeColor: cloud.typeColor,
        date: cloud.date,
        time: cloud.time,
        status: cloud.status,
        value: Number(cloud.value) || 0,
        valueUnit: typeof cloud.valueUnit === 'string' ? cloud.valueUnit : '',
        note: cloud.note,
        photo: '',
        photoFileId: cloud.photoFileId,
        photoStatus: cloud.photoStatus,
        createdAt: Number(cloud.clientCreatedAt) || cloudUpdatedAt || Date.now(),
        updatedAt: cloudUpdatedAt || Date.now(),
        deletedAt: 0,
        syncState: 'synced',
        syncedAt: Date.now(),
        serverId: cloud._id || '',
        version,
      })
      if (merged) {
        records.push(merged)
        indexByClientId[clientId] = records.length - 1
        changed += 1
      }
      return
    }

    const local = records[localIndex]
    if (local.syncState === 'synced') {
      if (cloudUpdatedAt && cloudUpdatedAt < local.updatedAt) {
        return
      }
    } else if (cloudUpdatedAt <= local.updatedAt) {
      // 本地还有未上传的修改，且时间不比云端旧，保留本地等待上传。
      return
    }

    if (cloudDeletedAt) {
      local.deletedAt = cloudDeletedAt
      local.updatedAt = cloudUpdatedAt || local.updatedAt
      local.syncState = 'synced'
      local.syncedAt = Date.now()
      local.serverId = cloud._id || local.serverId
      local.version = version
      changed += 1
      return
    }

    local.date = cloud.date || local.date
    local.time = cloud.time || local.time
    if (cloud.typeId) {
      local.typeId = String(cloud.typeId).slice(0, 64)
      local.typeKey = typeof cloud.typeKey === 'string' ? cloud.typeKey.slice(0, 32) : local.typeKey
      local.typeName = typeof cloud.typeName === 'string' ? cloud.typeName.slice(0, 20) : local.typeName
      local.typeIcon = typeof cloud.typeIcon === 'string' ? cloud.typeIcon.slice(0, 4) : local.typeIcon
      local.typeColor = typeof cloud.typeColor === 'string' ? cloud.typeColor : local.typeColor
    }
    local.status = STATUS_VALUES.indexOf(cloud.status) > -1 ? cloud.status : local.status
    local.value = Number(cloud.value) || 0
    local.valueUnit = typeof cloud.valueUnit === 'string' ? cloud.valueUnit : local.valueUnit
    local.note = typeof cloud.note === 'string' ? cloud.note.slice(0, NOTE_LIMIT) : local.note
    const nextPhotoFileId = typeof cloud.photoFileId === 'string' ? cloud.photoFileId : ''
    if (nextPhotoFileId !== local.photoFileId) {
      local.photo = ''
    }
    local.photoFileId = nextPhotoFileId
    local.photoStatus = PHOTO_STATES.indexOf(cloud.photoStatus) > -1
      ? cloud.photoStatus
      : local.photoStatus
    local.createdAt = Number(cloud.clientCreatedAt) || local.createdAt
    local.updatedAt = cloudUpdatedAt || local.updatedAt
    local.deletedAt = 0
    local.syncState = 'synced'
    local.syncedAt = Date.now()
    local.serverId = cloud._id || local.serverId
    local.version = version
    changed += 1
  })

  if (changed > 0) {
    persist(records, true)
  }
  return changed
}

function purgeRecordsByType(typeId, typeKey) {
  if (!typeId && !typeKey) {
    return []
  }
  const records = loadAllRecords()
  const kept = []
  const removed = []
  records.forEach((record) => {
    const matched = record && (
      (typeId && record.typeId === typeId)
      || (typeKey && record.typeKey === typeKey)
    )
    if (matched) {
      removed.push(record)
    } else {
      kept.push(record)
    }
  })
  if (!removed.length) {
    return []
  }
  if (!persist(kept)) {
    return []
  }
  return removed
}

function getCurrentRecordDefaults() {
  const now = new Date()
  return {
    date: formatDate(now),
    time: formatTime(now),
    status: 'normal',
    note: '',
    photo: '',
  }
}

module.exports = {
  STORAGE_KEY,
  LEGACY_STORAGE_KEY,
  LEGACY_POOP_V2_KEY,
  LEGACY_POOP_V1_KEY,
  LEGACY_BACKUP_KEY,
  NOTE_LIMIT,
  SYNC_STATES,
  PHOTO_STATES,
  STATUS_VALUES,
  loadAllRecords,
  addRecord,
  updateRecord,
  softDeleteRecord,
  getRecordById,
  getRecordByClientId,
  getPendingRecords,
  countPendingRecords,
  getPendingPhotoRecords,
  markPhotoUploaded,
  markSynced,
  mergeCloudRecords,
  purgeRecordsByType,
  getCurrentRecordDefaults,
}
