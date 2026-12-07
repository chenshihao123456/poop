const cloudSync = require('./cloud-sync')
const store = require('./type-store')

let syncPromise = null
let lastTry = 0

function canUseCloud() {
  if (!wx.cloud || typeof wx.cloud.database !== 'function') {
    return false
  }
  try {
    return cloudSync.getState().enabled === true
  } catch (error) {
    return false
  }
}

function getCollection() {
  return wx.cloud.database().collection('checkin_types')
}

function toCloudData(type) {
  return {
    clientId: type.clientId,
    name: type.name,
    icon: type.icon,
    color: type.color,
    statuses: type.statuses,
    quickEnabled: type.quickEnabled === true,
    sortOrder: type.sortOrder,
    deletedAt: type.deletedAt,
    clientCreatedAt: type.createdAt,
    clientUpdatedAt: type.updatedAt,
  }
}

async function pushPendingTypes(database) {
  const pending = store.getPendingTypes()
  let synced = 0
  for (let index = 0; index < pending.length; index += 1) {
    const type = pending[index]
    try {
      const data = toCloudData(type)
      if (!type.serverId && type.deletedAt) {
        store.markTypeSynced(type.id, '', 0, type.updatedAt)
        continue
      }
      if (type.serverId) {
        await database.collection('checkin_types').doc(type.serverId).update({
          data: Object.assign({}, data, {
            version: Number(type.version || 0) + 1,
            updatedAt: database.serverDate(),
          }),
        })
        store.markTypeSynced(type.id, type.serverId, Number(type.version || 0) + 1, type.updatedAt)
      } else {
        const added = await database.collection('checkin_types').add({
          data: Object.assign({}, data, {
            version: 1,
            createdAt: database.serverDate(),
            updatedAt: database.serverDate(),
          }),
        })
        store.markTypeSynced(type.id, added._id, 1, type.updatedAt)
      }
      synced += 1
    } catch (error) {
      console.error('type sync failed', type.id, error)
    }
  }
  return synced
}

async function pullTypes(database) {
  const result = await database.collection('checkin_types').limit(100).get()
  return store.mergeCloudTypes(result.data || [])
}

async function doSync() {
  if (!canUseCloud()) {
    return { synced: 0, pulled: 0 }
  }
  const database = wx.cloud.database()
  const synced = await pushPendingTypes(database)
  const pulled = await pullTypes(database)
  return { synced, pulled }
}

function syncTypes(force) {
  const now = Date.now()
  if (!force && now - lastTry < 5000) {
    return Promise.resolve({ synced: 0, pulled: 0 })
  }
  lastTry = now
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
  syncTypes,
}
