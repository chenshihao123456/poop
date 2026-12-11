const config = require('../config/cloud')
const cloudSync = require('./cloud-sync')
const cloudTypes = require('./cloud-types')
const store = require('./record-store')
const typeStore = require('./type-store')
const { removePhoto } = require('./photo')

const PAGE_SIZE = 100
const MAX_RECORDS = 2000
const FUNCTION_NAME = config.functionName || 'syncRecords'

let syncPromise = null

function canUseCloud() {
  if (!wx.cloud || typeof wx.cloud.callFunction !== 'function') {
    return false
  }
  try {
    return cloudSync.getState().enabled === true
  } catch (error) {
    return false
  }
}

function canCallCloud() {
  if (!wx.cloud || typeof wx.cloud.callFunction !== 'function') {
    return false
  }
  try {
    const state = cloudSync.getState()
    return state.configured === true && state.cloudReady === true
  } catch (error) {
    return false
  }
}

function callFunction(data) {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name: FUNCTION_NAME,
      data,
      success: resolve,
      fail: reject,
    })
  })
}

function getDeletedCustomTypeIds() {
  const deleted = {}
  typeStore.loadAllCustomTypes().forEach((type) => {
    if (type && type.deletedAt) {
      deleted[type.id] = true
    }
  })
  return deleted
}

function purgeDeletedCustomTypeRecords() {
  const deletedTypes = typeStore.loadAllCustomTypes().filter((type) => type && type.deletedAt)
  deletedTypes.forEach((type) => {
    const removed = store.purgeRecordsByType(type.id, type.key || '')
    removed.forEach((record) => {
      if (record.photo) {
        removePhoto(record.photo)
      }
    })
  })
}

async function pullRecords() {
  const records = []
  let offset = 0

  while (offset < MAX_RECORDS) {
    const response = await callFunction({
      action: 'pull',
      offset,
      limit: PAGE_SIZE,
    })
    const result = response && response.result
    if (!result || result.ok !== true) {
      throw new Error((result && result.message) || '云端数据拉取失败')
    }
    const batch = Array.isArray(result.records) ? result.records : []
    records.push(...batch)
    if (!result.hasMore || batch.length < PAGE_SIZE) {
      break
    }
    offset += PAGE_SIZE
  }

  const deletedTypeIds = getDeletedCustomTypeIds()
  return store.mergeCloudRecords(records.filter((record) => (
    record
    && record.typeId !== 'sys_fitness'
    && record.typeKey !== 'fitness'
    && !deletedTypeIds[record.typeId]
  )))
}

function purgeCloudFitness() {
  if (!canCallCloud()) {
    return Promise.resolve(0)
  }
  return callFunction({
    action: 'purge-fitness',
  })
    .then((response) => {
      const result = response && response.result
      return result && result.ok ? (Number(result.deleted) || 0) : 0
    })
    .catch(() => 0)
}

function purgeTypeRecords(typeId) {
  if (!typeId || String(typeId).indexOf('type_') !== 0 || !canCallCloud()) {
    return Promise.resolve(0)
  }
  return callFunction({
    action: 'purge-type',
    typeId: String(typeId),
  })
    .then((response) => {
      const result = response && response.result
      return result && result.ok ? (Number(result.deleted) || 0) : 0
    })
    .catch(() => 0)
}

async function doSync() {
  if (!canUseCloud()) {
    return {
      enabled: false,
      pulled: 0,
      pushed: 0,
    }
  }

  // 先同步类型，保证记录能找到对应类型定义。
  try {
    await cloudTypes.syncTypes(true)
    purgeDeletedCustomTypeRecords()
  } catch (error) {
    console.error('type sync before record pull failed', error)
  }

  const pulled = await pullRecords()
  let pushed = 0
  try {
    const result = await cloudSync.syncNow()
    pushed = Number(result && result.synced) || 0
  } catch (error) {
    console.error('push records after pull failed', error)
  }

  return {
    enabled: true,
    pulled,
    pushed,
  }
}

function syncAll() {
  if (!canUseCloud()) {
    return Promise.resolve({
      enabled: false,
      pulled: 0,
      pushed: 0,
    })
  }
  if (syncPromise) {
    return syncPromise
  }
  syncPromise = doSync()
    .then((result) => {
      syncPromise = null
      return result
    })
    .catch((error) => {
      syncPromise = null
      throw error
    })
  return syncPromise
}

module.exports = {
  syncAll,
  pullRecords,
  purgeCloudFitness,
  purgeTypeRecords,
}
