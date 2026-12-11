const config = require('../config/cloud')
const store = require('./record-store')

const CONSENT_KEY = 'poop.cloud.consent.v2'
const LAST_SYNC_KEY = 'poop.cloud.lastSync.v1'
const FUNCTION_NAME = config.functionName || 'syncRecords'
const BATCH_SIZE = Math.max(1, Math.min(50, Number(config.batchSize) || 10))

const state = {
  configured: false,
  consent: false,
  cloudReady: false,
  initialized: false,
  syncing: false,
  pendingCount: 0,
  lastSyncAt: 0,
  lastError: '',
}

let listeners = []
let scheduleTimer = null
let syncPromise = null
let syncRequested = false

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

function getSnapshot() {
  return Object.assign({}, state, {
    enabled: state.configured && state.consent && state.cloudReady,
  })
}

function notify() {
  const snapshot = getSnapshot()
  listeners.slice().forEach((listener) => {
    try {
      listener(snapshot)
    } catch (error) {
      // 页面监听异常不影响同步流程。
    }
  })
}

function init(force) {
  if (state.initialized && !force) {
    return getSnapshot()
  }
  if (force && state.cloudReady) {
    return getSnapshot()
  }

  state.configured = Boolean(String(config.envId || '').trim())
  state.consent = readStorage(CONSENT_KEY) === true
  state.lastSyncAt = Math.max(0, Number(readStorage(LAST_SYNC_KEY)) || 0)
  state.pendingCount = store.countPendingRecords()
  state.initialized = true
  state.cloudReady = false
  state.lastError = ''

  if (state.configured) {
    if (!wx.cloud || typeof wx.cloud.init !== 'function' || typeof wx.cloud.callFunction !== 'function') {
      state.lastError = '当前基础库不支持云开发'
    } else {
      try {
        wx.cloud.init({
          env: String(config.envId).trim(),
          traceUser: true,
        })
        state.cloudReady = true
      } catch (error) {
        state.lastError = '云开发初始化失败'
        console.error('cloud init failed', error)
      }
    }
  }

  notify()
  return getSnapshot()
}

function scheduleSync(delay) {
  init()
  state.pendingCount = store.countPendingRecords()
  notify()

  const snapshot = getSnapshot()
  if (!snapshot.enabled || state.pendingCount === 0) {
    return
  }
  if (state.syncing) {
    syncRequested = true
    return
  }
  if (scheduleTimer) {
    clearTimeout(scheduleTimer)
  }

  const wait = typeof delay === 'number' ? delay : 600
  scheduleTimer = setTimeout(() => {
    scheduleTimer = null
    syncNow().catch(() => {})
  }, wait)
}

function grantConsent() {
  init()
  writeStorage(CONSENT_KEY, true)
  state.consent = true
  notify()
  return getSnapshot()
}

function syncNow() {
  init()
  if (scheduleTimer) {
    clearTimeout(scheduleTimer)
    scheduleTimer = null
  }

  if (!state.configured) {
    return Promise.reject(new Error('未配置云环境'))
  }
  if (!state.cloudReady) {
    return Promise.reject(new Error(state.lastError || '云开发未就绪'))
  }
  if (!state.consent) {
    return Promise.reject(new Error('请先开启云端备份'))
  }
  if (state.syncing) {
    return syncPromise || Promise.resolve({ synced: 0, failed: 0 })
  }

  const pending = store.getPendingRecords()
  state.pendingCount = pending.length

  if (!pending.length) {
    state.lastError = ''
    state.lastSyncAt = Date.now()
    writeStorage(LAST_SYNC_KEY, state.lastSyncAt)
    notify()
    return Promise.resolve({ synced: 0, failed: 0 })
  }

  state.syncing = true
  state.lastError = ''
  notify()

  syncPromise = runSync(pending)
    .then((result) => {
      state.syncing = false
      state.lastSyncAt = Date.now()
      writeStorage(LAST_SYNC_KEY, state.lastSyncAt)
      state.pendingCount = store.countPendingRecords()
      state.lastError = result.failed > 0
        ? `${result.failed} 条记录备份失败`
        : ''
      notify()

      if (syncRequested) {
        syncRequested = false
        if (result.failed === 0) {
          scheduleSync(300)
        }
      }
      return result
    })
    .catch((error) => {
      state.syncing = false
      state.lastError = normalizeError(error)
      state.pendingCount = store.countPendingRecords()
      syncRequested = false
      console.error('cloud sync failed', error)
      notify()
      throw error
    })

  return syncPromise
}

async function runSync(pending) {
  let synced = 0
  let failed = 0

  for (let offset = 0; offset < pending.length; offset += BATCH_SIZE) {
    const batch = pending.slice(offset, offset + BATCH_SIZE)
    const response = await callFunction({
      records: batch.map(toCloudPayload),
    })
    const result = response && response.result
    if (!result || result.ok !== true) {
      console.error('unexpected cloud response', result)
      let detail = ''
      if (result) {
        detail = result.message || result.errMsg || result.error || ''
        if (!detail) {
          try {
            detail = JSON.stringify(result).slice(0, 120)
          } catch (error) {
            detail = ''
          }
        }
      }
      throw new Error(detail ? `云端返回异常：${detail}` : '云端返回异常')
    }

    const items = Array.isArray(result.results) ? result.results : []
    const accepted = []
    items.forEach((item) => {
      if (item && item.ok !== false) {
        accepted.push(item)
      } else {
        failed += 1
      }
    })

    if (items.length < batch.length) {
      failed += batch.length - items.length
    }

    if (accepted.length > 0) {
      store.markSynced(accepted, Number(result.serverTime) || Date.now())
    }

    synced += accepted.length
    state.pendingCount = store.countPendingRecords()
    notify()
  }

  return { synced, failed }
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

function toCloudPayload(record) {
  return {
    clientId: record.clientId,
    typeId: record.typeId,
    typeKey: record.typeKey,
    typeName: record.typeName,
    typeIcon: record.typeIcon,
    typeColor: record.typeColor,
    date: record.date,
    time: record.time,
    status: record.status,
    value: record.value || 0,
    valueUnit: record.valueUnit || '',
    note: record.note,
    photoStatus: record.photoStatus,
    photoFileId: record.photoFileId,
    deletedAt: record.deletedAt,
    clientCreatedAt: record.createdAt,
    clientUpdatedAt: record.updatedAt,
    version: record.version,
  }
}

function normalizeError(error) {
  let message = ''
  if (typeof error === 'string') {
    message = error
  } else if (error && error.errMsg) {
    message = error.errMsg
  } else if (error && error.message) {
    message = error.message
  }
  if (!message) {
    message = '同步失败，请稍后重试'
  }
  message = String(message)
  const lower = message.toLowerCase()
  if (lower.indexOf('"hello":"world"') > -1 || lower.indexOf('hello world') > -1) {
    message = '云函数仍是默认模板，请上传 cloudfunctions/syncRecords 代码'
  } else if (lower.indexOf('all records failed') > -1) {
    message = '云端写入失败，请检查 records 集合'
  } else if (lower.indexOf('functionname') > -1 || lower.indexOf('function not found') > -1 || lower.indexOf('function_not_found') > -1) {
    message = '云函数 syncRecords 未部署'
  } else if (lower.indexOf('cannot find module') > -1 || lower.indexOf('module_not_found') > -1) {
    message = '云函数依赖未安装，请重新部署并安装依赖'
  } else if (lower.indexOf('-501000') > -1) {
    message = '云环境或云函数未就绪'
  } else if (lower.indexOf('collection') > -1 && (lower.indexOf('not exist') > -1 || lower.indexOf('not found') > -1)) {
    message = 'records 集合未创建'
  } else if (lower.indexOf('unauthorized') > -1) {
    message = '登录状态异常，请重新进入小程序'
  } else if (lower.indexOf('permission') > -1 || lower.indexOf('auth') > -1) {
    message = '云开发权限异常，请检查集合权限'
  } else if (lower.indexOf('timeout') > -1) {
    message = '云函数执行超时，请调大超时时间'
  } else if (lower.indexOf('network') > -1 || lower.indexOf('offline') > -1) {
    message = '网络不可用，请联网后重试'
  }
  return message.length > 80 ? message.slice(0, 80) : message
}

function getState() {
  init()
  return getSnapshot()
}

function subscribe(listener) {
  if (typeof listener !== 'function') {
    return function noop() {}
  }
  listeners.push(listener)
  init()
  try {
    listener(getSnapshot())
  } catch (error) {
    // 忽略页面监听异常。
  }
  return function unsubscribe() {
    listeners = listeners.filter((item) => item !== listener)
  }
}

module.exports = {
  init,
  getState,
  subscribe,
  scheduleSync,
  grantConsent,
  syncNow,
}
