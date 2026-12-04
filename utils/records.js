const store = require('./record-store')
const cloudSync = require('./cloud-sync')

function loadRecords() {
  return store.loadAllRecords().filter((record) => !record.deletedAt)
}

function addRecord(input) {
  const record = store.addRecord(input)
  if (record) {
    cloudSync.scheduleSync()
  }
  return record
}

function updateRecord(id, patch) {
  const record = store.updateRecord(id, patch)
  if (record) {
    cloudSync.scheduleSync()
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

module.exports = {
  STORAGE_KEY: store.STORAGE_KEY,
  LEGACY_STORAGE_KEY: store.LEGACY_STORAGE_KEY,
  NOTE_LIMIT: store.NOTE_LIMIT,
  STATUS_OPTIONS: store.STATUS_OPTIONS,
  loadRecords,
  addRecord,
  updateRecord,
  removeRecord,
  getRecord,
  getRecordsByDate,
  getStatusMeta: store.getStatusMeta,
  getCurrentRecordDefaults: store.getCurrentRecordDefaults,
  initCloudSync: cloudSync.init,
  scheduleCloudSync: cloudSync.scheduleSync,
  getCloudSyncState: cloudSync.getState,
  subscribeCloudSync: cloudSync.subscribe,
  grantCloudConsent: cloudSync.grantConsent,
  syncNow: cloudSync.syncNow,
}
