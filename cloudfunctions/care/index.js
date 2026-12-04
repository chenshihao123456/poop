const cloud = require('wx-server-sdk')
const crypto = require('crypto')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
})

const db = cloud.database()
const records = db.collection('records')
const invites = db.collection('care_invites')
const links = db.collection('care_links')
const users = db.collection('users')

const NOTE_LIMIT = 60
const INVITE_TTL = 24 * 60 * 60 * 1000
const VALID_STATUSES = ['smooth', 'normal', 'hard']

function cleanString(value, maxLength) {
  return typeof value === 'string' ? value.slice(0, maxLength) : ''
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

function normalizeRecordInput(raw) {
  if (!raw) {
    return null
  }
  const date = cleanString(raw.date, 10)
  const time = cleanString(raw.time, 5)
  if (!isValidDate(date) || !isValidTime(time)) {
    return null
  }
  return {
    date,
    time,
    status: VALID_STATUSES.indexOf(raw.status) > -1 ? raw.status : 'normal',
    note: cleanString(raw.note, NOTE_LIMIT),
  }
}

function createToken() {
  return crypto.randomBytes(18).toString('hex')
}

function createClientId() {
  return `r_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`
}

async function getUserName(openid) {
  try {
    const result = await users.where({ _openid: openid }).limit(1).get()
    if (result.data.length > 0) {
      return cleanString(result.data[0].nickname, 20)
    }
  } catch (error) {
    // users 集合可能尚未创建，使用兜底称呼。
  }
  return ''
}

async function createInvite(openid, event) {
  const ownerName = (await getUserName(openid)) || cleanString(event.ownerName, 20) || '朋友'
  const token = createToken()
  const expiresAt = Date.now() + INVITE_TTL

  await invites.add({
    data: {
      token,
      ownerOpenId: openid,
      ownerName,
      status: 'active',
      usedBy: '',
      usedAt: 0,
      createdAt: db.serverDate(),
      expiresAt,
    },
  })

  return {
    ok: true,
    token,
    ownerName,
    expiresAt,
  }
}

async function acceptInvite(openid, event) {
  const token = cleanString(event.token, 128)
  if (!token) {
    return { ok: false, message: '邀请链接无效' }
  }

  const result = await invites.where({ token }).limit(1).get()
  if (!result.data.length) {
    return { ok: false, message: '邀请不存在或已失效' }
  }

  const invite = result.data[0]
  if (Number(invite.expiresAt) < Date.now()) {
    return { ok: false, message: '邀请已过期，请让家人重新邀请' }
  }
  if (invite.ownerOpenId === openid) {
    return { ok: false, message: '不能接受自己的邀请' }
  }
  if (invite.usedBy && invite.usedBy !== openid) {
    return { ok: false, message: '这个邀请已经被其他人使用' }
  }

  const existing = await links.where({
    ownerOpenId: invite.ownerOpenId,
    helperOpenId: openid,
    status: 'active',
  }).limit(1).get()

  if (existing.data.length > 0) {
    return {
      ok: true,
      linkId: existing.data[0]._id,
      ownerName: existing.data[0].ownerName || invite.ownerName,
      helperName: existing.data[0].helperName || '家人',
    }
  }

  if (invite.usedBy === openid) {
    return { ok: false, message: '邀请已失效，请让家人重新邀请' }
  }

  const helperName = (await getUserName(openid)) || '家人'
  const added = await links.add({
    data: {
      ownerOpenId: invite.ownerOpenId,
      helperOpenId: openid,
      ownerName: invite.ownerName || '朋友',
      helperName,
      status: 'active',
      createdAt: db.serverDate(),
      updatedAt: db.serverDate(),
    },
  })

  await invites.doc(invite._id).update({
    data: {
      usedBy: openid,
      usedAt: db.serverDate(),
      status: 'used',
    },
  })

  return {
    ok: true,
    linkId: added._id,
    ownerName: invite.ownerName || '朋友',
    helperName,
  }
}

async function addRecord(openid, event) {
  const linkId = cleanString(event.linkId, 128)
  if (!linkId) {
    return { ok: false, message: '邀请关系不存在' }
  }

  const linkResult = await links.doc(linkId).get()
  const link = linkResult.data
  if (!link || link.status !== 'active' || link.helperOpenId !== openid) {
    return { ok: false, message: '没有权限帮这个用户记录' }
  }

  const input = normalizeRecordInput(event)
  if (!input) {
    return { ok: false, message: '记录内容不完整' }
  }

  const now = Date.now()
  const clientId = createClientId()
  const helperName = link.helperName || (await getUserName(openid)) || '家人'

  await records.add({
    data: {
      _openid: link.ownerOpenId,
      ownerOpenId: link.ownerOpenId,
      clientId,
      date: input.date,
      time: input.time,
      status: input.status,
      note: input.note,
      photoFileId: '',
      photoStatus: 'none',
      deletedAt: 0,
      clientCreatedAt: now,
      clientUpdatedAt: now,
      version: 1,
      createdAt: db.serverDate(),
      updatedAt: db.serverDate(),
      createdByOpenId: openid,
      createdByName: helperName,
    },
  })

  return {
    ok: true,
    clientId,
    record: {
      date: input.date,
      time: input.time,
      status: input.status,
      note: input.note,
    },
  }
}

async function listLinks(openid) {
  const result = await links.where({
    ownerOpenId: openid,
    status: 'active',
  }).limit(50).get()

  const sorted = result.data.slice().sort((a, b) => {
    const timeA = new Date(a.createdAt).getTime() || 0
    const timeB = new Date(b.createdAt).getTime() || 0
    return timeB - timeA
  })

  return {
    ok: true,
    links: sorted.map((item) => ({
      linkId: item._id,
      helperName: item.helperName || '家人',
      createdAt: item.createdAt,
    })),
  }
}

async function revokeLink(openid, event) {
  const linkId = cleanString(event.linkId, 128)
  if (!linkId) {
    return { ok: false, message: '邀请关系不存在' }
  }
  const result = await links.doc(linkId).get()
  const link = result.data
  if (!link || link.ownerOpenId !== openid) {
    return { ok: false, message: '没有权限操作这个邀请' }
  }
  await links.doc(linkId).update({
    data: {
      status: 'revoked',
      updatedAt: db.serverDate(),
    },
  })
  return { ok: true }
}

exports.main = async (event) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  if (!openid) {
    return { ok: false, message: '未获取到微信身份' }
  }

  const action = event && event.action
  try {
    switch (action) {
      case 'createInvite':
        return await createInvite(openid, event)
      case 'acceptInvite':
        return await acceptInvite(openid, event)
      case 'addRecord':
        return await addRecord(openid, event)
      case 'listLinks':
        return await listLinks(openid)
      case 'revokeLink':
        return await revokeLink(openid, event)
      default:
        return { ok: false, message: '不支持的操作' }
    }
  } catch (error) {
    console.error('care action failed', action, error)
    return { ok: false, message: '操作失败，请稍后重试' }
  }
}
