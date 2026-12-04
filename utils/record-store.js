const { isValidDate, formatDate, formatTime } = require('./date')

const STORAGE_KEY = 'poop.records.v2'
const LEGACY_STORAGE_KEY = 'poop.records.v1'
const LEGACY_BACKUP_KEY = 'poop.records.v1.backup'
const NOTE_LIMIT = 60
const SYNC_STATES = ['pending', 'synced', 'failed']
const PHOTO_STATES = ['none', 'pending', 'uploaded', 'failed']

const STATUS_MAP = {
  smooth: {
    label: '顺畅',
    emoji: '😌',
    desc: '轻松搞定',
  },
  normal: {
    label: '一般',
    emoji: '🙂',
    desc: '还算顺利',
  },
  hard: {
    label: '费力',
    emoji: '😣',
    desc: '有点费劲',
  },
}

const STATUS_OPTIONS = Object.keys(STATUS_MAP).map((value) => ({
  value,
  label: STATUS_MAP[value].label,
  emoji: STATUS_MAP[value].emoji,
  desc: STATUS_MAP[value].desc,
}))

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

function normalizeRecord(raw) {
  if (!raw || typeof raw !== 'object') {
    return null
  }
  if (!isValidDate(raw.date) || !isValidTime(raw.time)) {
    return null
  }

  const status = STATUS_MAP[raw.status] ? raw.status : 'normal'
  const note = typeof raw.note === 'string' ? raw.note.slice(0, NOTE_LIMIT) : ''
  const photo = typeof raw.photo === 'string' ? raw.photo : ''
  const createdByName = typeof raw.createdByName === 'string'
    ? raw.createdByName.slice(0, 20)
    : ''
  const id = String(raw.id || raw.clientId || createId())
  const clientId = String(raw.clientId || id)
  const createdAt = Number(raw.createdAt) || Date.now()
  const updatedAt = Number(raw.updatedAt) || createdAt
  const deletedAt = Math.max(0, Number(raw.deletedAt) || 0)
  const photoFileId = typeof raw.photoFileId === 'string' ? raw.photoFileId : ''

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
    date: raw.date,
    time: raw.time,
    status,
    note,
    photo,
    photoFileId,
    photoStatus,
    createdByName,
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

function migrateLegacy() {
  const legacy = readStorage(LEGACY_STORAGE_KEY)
  if (!Array.isArray(legacy)) {
    return []
  }
  writeStorage(LEGACY_BACKUP_KEY, legacy)
  const migrated = normalizeList(legacy)
  writeStorage(STORAGE_KEY, migrated)
  return migrated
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

  const photoChanged = Boolean(patch)
    && Object.prototype.hasOwnProperty.call(patch, 'photo')
    && patch.photo !== previous.photo
  if (photoChanged) {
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
        date: cloud.date,
        time: cloud.time,
        status: cloud.status,
        note: cloud.note,
        photo: '',
        photoFileId: cloud.photoFileId,
        photoStatus: cloud.photoStatus,
        createdByName: cloud.createdByName,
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
    if (local.syncState !== 'synced') {
      return
    }
    if (cloudUpdatedAt && cloudUpdatedAt < local.updatedAt) {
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
    local.status = STATUS_MAP[cloud.status] ? cloud.status : local.status
    local.note = typeof cloud.note === 'string' ? cloud.note.slice(0, NOTE_LIMIT) : local.note
    local.photoFileId = typeof cloud.photoFileId === 'string' ? cloud.photoFileId : local.photoFileId
    local.photoStatus = PHOTO_STATES.indexOf(cloud.photoStatus) > -1
      ? cloud.photoStatus
      : local.photoStatus
    if (cloud.createdByName) {
      local.createdByName = String(cloud.createdByName).slice(0, 20)
    }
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

function getStatusMeta(status) {
  return STATUS_MAP[status] || STATUS_MAP.normal
}

function getCurrentRecordDefaults() {
  const now = new Date()
  return {
    date: formatDate(now),
    time: formatTime(now),
    status: 'smooth',
    note: '',
    photo: '',
  }
}

module.exports = {
  STORAGE_KEY,
  LEGACY_STORAGE_KEY,
  LEGACY_BACKUP_KEY,
  NOTE_LIMIT,
  SYNC_STATES,
  PHOTO_STATES,
  STATUS_OPTIONS,
  loadAllRecords,
  addRecord,
  updateRecord,
  softDeleteRecord,
  getRecordById,
  getRecordByClientId,
  getPendingRecords,
  countPendingRecords,
  markSynced,
  mergeCloudRecords,
  getStatusMeta,
  getCurrentRecordDefaults,
}
