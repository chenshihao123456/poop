const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
})

const db = cloud.database()
const records = db.collection('records')

const MAX_BATCH = 50
const NOTE_LIMIT = 60
const VALID_STATUSES = ['smooth', 'normal', 'hard']
const VALID_PHOTO_STATUSES = ['none', 'pending', 'uploaded', 'failed']

function cleanString(value, maxLength) {
  return typeof value === 'string' ? value.slice(0, maxLength) : ''
}

function toNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

function isValidDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '')
  if (!match) {
    return false
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
}

function isValidTime(value) {
  const match = /^(\d{2}):(\d{2})$/.exec(value || '')
  if (!match) {
    return false
  }
  const hour = Number(match[1])
  const minute = Number(match[2])
  return hour >= 0 && hour < 24 && minute >= 0 && minute < 60
}

function normalizeIncoming(raw) {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const clientId = cleanString(raw.clientId, 64)
  const date = cleanString(raw.date, 10)
  const time = cleanString(raw.time, 5)
  if (!clientId || !isValidDate(date) || !isValidTime(time)) {
    return null
  }

  const note = cleanString(raw.note, NOTE_LIMIT)
  const photoFileId = cleanString(raw.photoFileId, 512)
  const photoStatus = VALID_PHOTO_STATUSES.indexOf(raw.photoStatus) > -1
    ? raw.photoStatus
    : (photoFileId ? 'uploaded' : 'none')
  const status = VALID_STATUSES.indexOf(raw.status) > -1 ? raw.status : 'normal'
  const numericValue = toNumber(raw.value)
  const value = numericValue > 0 ? Math.round(numericValue * 10) / 10 : 0
  const valueUnit = cleanString(raw.valueUnit, 8)
  const now = Date.now()
  const clientCreatedAt = Math.max(1, toNumber(raw.clientCreatedAt) || now)
  const clientUpdatedAt = Math.max(clientCreatedAt, toNumber(raw.clientUpdatedAt) || clientCreatedAt)

  return {
    clientId,
    typeId: cleanString(raw.typeId, 64) || 'sys_bowel',
    typeKey: cleanString(raw.typeKey, 32) || 'bowel',
    typeName: cleanString(raw.typeName, 20) || '便便',
    typeIcon: cleanString(raw.typeIcon, 8) || '💩',
    typeColor: cleanString(raw.typeColor, 16) || '#8C6A37',
    date,
    time,
    status,
    value,
    valueUnit,
    note,
    photoFileId,
    photoStatus,
    deletedAt: Math.max(0, toNumber(raw.deletedAt)),
    clientCreatedAt,
    clientUpdatedAt,
  }
}

exports.main = async (event) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  if (!openid) {
    return {
      ok: false,
      message: 'unauthorized',
    }
  }

  if (event && event.action === 'purge-fitness') {
    let deleted = 0
    const files = []
    try {
      for (let index = 0; index < 50; index += 1) {
        const result = await records
          .where({ _openid: openid, typeId: 'sys_fitness' })
          .limit(100)
          .get()
        const list = result.data || []
        if (!list.length) {
          break
        }
        for (let itemIndex = 0; itemIndex < list.length; itemIndex += 1) {
          const item = list[itemIndex]
          if (item.photoFileId) {
            files.push(item.photoFileId)
          }
          await records.doc(item._id).remove()
          deleted += 1
        }
      }
      if (files.length && typeof cloud.deleteFile === 'function') {
        try {
          await cloud.deleteFile({ fileList: files })
        } catch (error) {
          console.error('purge fitness photos failed', error)
        }
      }
      return {
        ok: true,
        deleted,
      }
    } catch (error) {
      console.error('purge fitness records failed', error)
      return {
        ok: false,
        message: 'purge failed',
      }
    }
  }

  if (event && event.action === 'purge-type') {
    const typeId = cleanString(event.typeId, 64)
    if (!typeId || typeId.indexOf('type_') !== 0) {
      return {
        ok: false,
        message: 'invalid type',
      }
    }
    let deleted = 0
    const files = []
    try {
      for (let index = 0; index < 50; index += 1) {
        const result = await records
          .where({ _openid: openid, typeId })
          .limit(100)
          .get()
        const list = result.data || []
        if (!list.length) {
          break
        }
        for (let itemIndex = 0; itemIndex < list.length; itemIndex += 1) {
          const item = list[itemIndex]
          if (item.photoFileId) {
            files.push(item.photoFileId)
          }
          await records.doc(item._id).remove()
          deleted += 1
        }
      }
      if (files.length && typeof cloud.deleteFile === 'function') {
        try {
          await cloud.deleteFile({ fileList: files })
        } catch (error) {
          console.error('purge type photos failed', error)
        }
      }
      return {
        ok: true,
        deleted,
      }
    } catch (error) {
      console.error('purge type records failed', error)
      return {
        ok: false,
        message: 'purge type failed',
      }
    }
  }

  if (event && event.action === 'pull') {
    const offset = Math.max(0, Number(event.offset) || 0)
    const limit = Math.max(1, Math.min(100, Number(event.limit) || 100))
    try {
      const result = await records
        .where({ _openid: openid })
        .skip(offset)
        .limit(limit)
        .get()
      const list = result.data || []
      return {
        ok: true,
        records: list,
        hasMore: list.length === limit,
      }
    } catch (error) {
      console.error('pull records failed', error)
      return {
        ok: false,
        message: 'pull failed',
      }
    }
  }

  const list = Array.isArray(event && event.records) ? event.records.slice(0, MAX_BATCH) : []
  if (!list.length) {
    return {
      ok: false,
      message: 'records required',
    }
  }

  const results = []

  for (let index = 0; index < list.length; index += 1) {
    const incoming = normalizeIncoming(list[index])
    if (!incoming) {
      results.push({
        ok: false,
        clientId: list[index] && list[index].clientId,
        error: 'invalid record',
      })
      continue
    }

    try {
      const existing = await records
        .where({
          _openid: openid,
          clientId: incoming.clientId,
        })
        .limit(1)
        .get()

      if (existing.data.length > 0) {
        const current = existing.data[0]
        if (Number(current.clientUpdatedAt) >= incoming.clientUpdatedAt && current.typeId) {
          results.push({
            ok: true,
            clientId: incoming.clientId,
            serverId: current._id,
            version: current.version || 0,
            uploadedUpdatedAt: incoming.clientUpdatedAt,
            skipped: true,
          })
          continue
        }

        const nextVersion = Number(current.version || 0) + 1
        await records.doc(current._id).update({
          data: {
            typeId: incoming.typeId,
            typeKey: incoming.typeKey,
            typeName: incoming.typeName,
            typeIcon: incoming.typeIcon,
            typeColor: incoming.typeColor,
            date: incoming.date,
            time: incoming.time,
            status: incoming.status,
            value: incoming.value,
            valueUnit: incoming.valueUnit,
            note: incoming.note,
            photoFileId: incoming.photoFileId,
            photoStatus: incoming.photoStatus,
            deletedAt: incoming.deletedAt,
            clientUpdatedAt: incoming.clientUpdatedAt,
            version: nextVersion,
            updatedAt: db.serverDate(),
          },
        })
        results.push({
          ok: true,
          clientId: incoming.clientId,
          serverId: current._id,
          version: nextVersion,
          uploadedUpdatedAt: incoming.clientUpdatedAt,
        })
        continue
      }

      const added = await records.add({
        data: {
          _openid: openid,
          clientId: incoming.clientId,
          typeId: incoming.typeId,
          typeKey: incoming.typeKey,
          typeName: incoming.typeName,
          typeIcon: incoming.typeIcon,
          typeColor: incoming.typeColor,
          date: incoming.date,
          time: incoming.time,
          status: incoming.status,
          value: incoming.value,
          valueUnit: incoming.valueUnit,
          note: incoming.note,
          photoFileId: incoming.photoFileId,
          photoStatus: incoming.photoStatus,
          deletedAt: incoming.deletedAt,
          clientCreatedAt: incoming.clientCreatedAt,
          clientUpdatedAt: incoming.clientUpdatedAt,
          version: 1,
          createdAt: db.serverDate(),
          updatedAt: db.serverDate(),
        },
      })
      results.push({
        ok: true,
        clientId: incoming.clientId,
        serverId: added._id,
        version: 1,
        uploadedUpdatedAt: incoming.clientUpdatedAt,
      })
    } catch (error) {
      console.error('sync record failed', incoming.clientId, error)
      results.push({
        ok: false,
        clientId: incoming.clientId,
        error: 'write failed',
      })
    }
  }

  const successCount = results.filter((item) => item.ok).length
  if (successCount === 0) {
    return {
      ok: false,
      message: 'all records failed',
      results,
      serverTime: Date.now(),
    }
  }

  return {
    ok: true,
    results,
    serverTime: Date.now(),
  }
}
