const store = require('./record-store')

const CARE_FUNCTION = 'care'
const LAST_PULL_KEY = 'poop.care.lastPull.v1'
let pullPromise = null
let lastPullTry = 0

function ensureCloud() {
  if (!wx.cloud || typeof wx.cloud.callFunction !== 'function') {
    throw new Error('云开发未初始化')
  }
}

function callCare(action, data) {
  return new Promise((resolve, reject) => {
    try {
      ensureCloud()
    } catch (error) {
      reject(error)
      return
    }

    wx.cloud.callFunction({
      name: CARE_FUNCTION,
      data: Object.assign({ action }, data || {}),
      success: (res) => {
        const result = res && res.result
        if (!result || result.ok !== true) {
          reject(new Error((result && result.message) || '操作失败，请稍后重试'))
          return
        }
        resolve(result)
      },
      fail: reject,
    })
  })
}

function createInvite(ownerName) {
  return callCare('createInvite', {
    ownerName,
  })
}

function acceptInvite(token) {
  return callCare('acceptInvite', {
    token,
  })
}

function addRecordForOwner(data) {
  return callCare('addRecord', data)
}

function listLinks() {
  return callCare('listLinks')
}

function revokeLink(linkId) {
  return callCare('revokeLink', {
    linkId,
  })
}

function readLastPull() {
  try {
    return Math.max(0, Number(wx.getStorageSync(LAST_PULL_KEY)) || 0)
  } catch (error) {
    return 0
  }
}

function writeLastPull(value) {
  try {
    wx.setStorageSync(LAST_PULL_KEY, value)
  } catch (error) {
    // 拉取游标写入失败不影响本地记录。
  }
}

function toTimestamp(value) {
  if (value instanceof Date) {
    return value.getTime()
  }
  const time = new Date(value).getTime()
  return isNaN(time) ? 0 : time
}

async function doPull() {
  if (!wx.cloud || typeof wx.cloud.database !== 'function') {
    return 0
  }

  const database = wx.cloud.database()
  const command = database.command
  const records = database.collection('records')
  let since = readLastPull()
  let merged = 0

  for (let page = 0; page < 5; page += 1) {
    const result = await records
      .where({
        updatedAt: command.gt(new Date(since)),
      })
      .orderBy('updatedAt', 'asc')
      .limit(20)
      .get()

    const list = result && Array.isArray(result.data) ? result.data : []
    if (!list.length) {
      break
    }

    const changed = store.mergeCloudRecords(list)
    merged += changed

    const maxUpdatedAt = list.reduce((max, item) => {
      const timestamp = toTimestamp(item.updatedAt)
      return timestamp > max ? timestamp : max
    }, since)

    if (maxUpdatedAt <= since) {
      break
    }
    since = maxUpdatedAt
    writeLastPull(since)

    if (list.length < 20) {
      break
    }
  }

  return merged
}

function pullOwnerRecords(force) {
  const now = Date.now()
  if (!force && now - lastPullTry < 5000) {
    return Promise.resolve(0)
  }
  lastPullTry = now

  if (pullPromise) {
    return pullPromise
  }

  pullPromise = doPull()
    .then((count) => {
      pullPromise = null
      return count
    })
    .catch((error) => {
      pullPromise = null
      throw error
    })

  return pullPromise
}

module.exports = {
  CARE_FUNCTION,
  createInvite,
  acceptInvite,
  addRecordForOwner,
  listLinks,
  revokeLink,
  pullOwnerRecords,
}
