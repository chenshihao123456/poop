const store = require('./record-store')
const cloudSync = require('./cloud-sync')
const cloudPhoto = require('./cloud-photo')
const checkinTypes = require('./checkin-types')
const typeStore = require('./type-store')

function loadTypes() {
  return checkinTypes.getAllTypes(typeStore.loadCustomTypes())
}

function loadRecords() {
  return store.loadAllRecords().filter((record) => !record.deletedAt)
}

function getTypeById(typeId, includeDeleted) {
  const customTypes = includeDeleted
    ? typeStore.loadAllCustomTypes()
    : typeStore.loadCustomTypes()
  return checkinTypes.getTypeById(
    typeId,
    customTypes,
    includeDeleted === true,
  )
}

function normalizeStatus(type, status) {
  const value = status || checkinTypes.getDefaultStatus(type)
  return checkinTypes.STATUS_VALUES.indexOf(value) > -1
    ? value
    : checkinTypes.getDefaultStatus(type)
}

function addRecord(input) {
  const source = input || {}
  const type = getTypeById(source.typeId)
    || checkinTypes.getTypeById(checkinTypes.DEFAULT_TYPE_ID, typeStore.loadCustomTypes())
  if (!type) {
    return null
  }
  const record = store.addRecord(Object.assign({}, source, checkinTypes.getTypeSnapshot(type), {
    typeId: type.id,
    status: normalizeStatus(type, source.status),
  }))
  if (record) {
    cloudSync.scheduleSync()
    if (record.photo) {
      cloudPhoto.scheduleBackup()
    }
  }
  return record
}

function updateRecord(id, patch) {
  const previous = store.getRecordById(id)
  if (!previous || previous.deletedAt) {
    return null
  }
  const source = patch || {}
  const type = getTypeById(previous.typeId, true)
  const record = store.updateRecord(id, Object.assign({}, source, {
    typeId: previous.typeId,
    typeKey: previous.typeKey,
    typeName: previous.typeName,
    typeIcon: previous.typeIcon,
    typeColor: previous.typeColor,
    status: normalizeStatus(type, source.status || previous.status),
  }))
  if (record) {
    if (previous.photoFileId && previous.photoFileId !== record.photoFileId) {
      cloudPhoto.deleteCloudPhoto(previous.photoFileId)
    }
    cloudSync.scheduleSync()
    if (record.photo) {
      cloudPhoto.scheduleBackup()
    }
  }
  return record
}

function removeRecord(id) {
  const record = store.getRecordById(id)
  if (!record || record.deletedAt) {
    return false
  }
  const removed = store.softDeleteRecord(id)
  if (removed) {
    if (record.photoFileId) {
      cloudPhoto.deleteCloudPhoto(record.photoFileId)
    }
    cloudSync.scheduleSync()
  }
  return removed
}

function getRecord(id) {
  const record = store.getRecordById(id)
  return record && !record.deletedAt ? record : null
}

function getRecordsByDate(date) {
  return loadRecords()
    .filter((record) => record.date === date)
    .sort((a, b) => a.time.localeCompare(b.time))
}

function formatMetricValue(value) {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) {
    return ''
  }
  return Number.isInteger(number)
    ? String(number)
    : number.toFixed(1).replace(/\.0$/, '')
}

function getRecordSummary(record) {
  if (!record) {
    return ''
  }
  if (record.value > 0) {
    const valueText = formatMetricValue(record.value)
    return record.valueUnit ? `${valueText} ${record.valueUnit}` : valueText
  }
  const type = getTypeById(record.typeId, true)
  return checkinTypes.getStatusMeta(type, record.status).label
}

function getStatusOptions(typeId) {
  const type = getTypeById(typeId, true)
  return checkinTypes.getStatusOptions(type)
}

module.exports = {
  STORAGE_KEY: store.STORAGE_KEY,
  LEGACY_STORAGE_KEY: store.LEGACY_STORAGE_KEY,
  NOTE_LIMIT: store.NOTE_LIMIT,
  DEFAULT_TYPE_ID: checkinTypes.DEFAULT_TYPE_ID,
  loadTypes,
  getTypeById,
  getStatusOptions,
  getRecordSummary,
  formatMetricValue,
  loadRecords,
  addRecord,
  updateRecord,
  removeRecord,
  getRecord,
  getRecordsByDate,
  getCurrentRecordDefaults: store.getCurrentRecordDefaults,
  initCloudSync: cloudSync.init,
  scheduleCloudSync: cloudSync.scheduleSync,
  getCloudSyncState: cloudSync.getState,
  subscribeCloudSync: cloudSync.subscribe,
  grantCloudConsent: cloudSync.grantConsent,
  syncNow: cloudSync.syncNow,
}
