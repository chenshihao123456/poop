const {
  NICKNAME_LIMIT,
  loadProfile,
} = require('./profile')

const AUTH_KEY = 'poop.auth.v1'
const DEFAULT_WECHAT_NICKNAME = '微信用户'

function normalizeNickname(value) {
  const nickname = typeof value === 'string' ? value.trim() : ''
  return nickname.slice(0, NICKNAME_LIMIT)
}

function normalizeAvatar(value) {
  if (typeof value !== 'string') {
    return ''
  }
  const avatar = value.trim()
  if (!avatar) {
    return ''
  }
  return avatar.indexOf('http://') === 0
    ? `https://${avatar.slice(7)}`
    : avatar
}

function getSession() {
  let stored
  try {
    stored = wx.getStorageSync(AUTH_KEY)
  } catch (error) {
    return null
  }
  if (!stored || typeof stored !== 'object' || !stored.userId) {
    return null
  }
  return {
    userId: String(stored.userId),
    nickname: normalizeNickname(stored.nickname) || DEFAULT_WECHAT_NICKNAME,
    avatarUrl: normalizeAvatar(stored.avatarUrl),
    loginAt: Math.max(0, Number(stored.loginAt) || 0),
  }
}

function isLoggedIn() {
  return Boolean(getSession())
}

function saveSession(session) {
  try {
    wx.setStorageSync(AUTH_KEY, session)
  } catch (error) {
    // 本地会话写入失败不阻塞本次登录，下次进入可能重新登录。
  }
  return session
}

function clearSession() {
  try {
    wx.removeStorageSync(AUTH_KEY)
  } catch (error) {
    try {
      wx.setStorageSync(AUTH_KEY, '')
    } catch (ignore) {
      // 忽略清理失败。
    }
  }
}

function getDatabase() {
  if (!wx.cloud || typeof wx.cloud.database !== 'function') {
    throw new Error('云开发未初始化，请稍后重试')
  }
  return wx.cloud.database()
}

function resolveNickname(wechatNickname, preferredNickname) {
  const wechat = normalizeNickname(wechatNickname)
  if (wechat && wechat !== DEFAULT_WECHAT_NICKNAME) {
    return wechat
  }
  const preferred = normalizeNickname(preferredNickname)
  if (preferred) {
    return preferred
  }
  const localProfile = loadProfile()
  return normalizeNickname(localProfile.nickname) || DEFAULT_WECHAT_NICKNAME
}

async function upsertUser(userInfo, preferredNickname) {
  const database = getDatabase()
  const users = database.collection('users')
  const nickname = resolveNickname(userInfo && userInfo.nickName, preferredNickname)
  let avatarUrl = normalizeAvatar(userInfo && userInfo.avatarUrl)

  const existing = await users.limit(1).get()
  let userId = ''

  if (existing.data && existing.data.length > 0) {
    const current = existing.data[0]
    userId = current._id
    if (!avatarUrl) {
      avatarUrl = normalizeAvatar(current.avatarUrl)
    }
    await users.doc(userId).update({
      data: {
        nickname,
        avatarUrl,
        lastLoginAt: database.serverDate(),
        updatedAt: database.serverDate(),
      },
    })
  } else {
    const added = await users.add({
      data: {
        nickname,
        avatarUrl,
        createdAt: database.serverDate(),
        lastLoginAt: database.serverDate(),
        updatedAt: database.serverDate(),
      },
    })
    userId = added._id
  }

  return saveSession({
    userId,
    nickname,
    avatarUrl,
    loginAt: Date.now(),
  })
}

function login(preferredNickname) {
  return new Promise((resolve, reject) => {
    if (typeof wx.getUserProfile !== 'function') {
      reject(new Error('当前微信版本不支持授权登录'))
      return
    }
    wx.getUserProfile({
      desc: '用于展示头像和昵称',
      success: (res) => {
        upsertUser(res && res.userInfo, preferredNickname)
          .then(resolve)
          .catch(reject)
      },
      fail: reject,
    })
  })
}

function updateNickname(nickname) {
  return new Promise((resolve, reject) => {
    const session = getSession()
    if (!session) {
      reject(new Error('请先登录'))
      return
    }
    const cleanNickname = normalizeNickname(nickname)
    if (!cleanNickname) {
      reject(new Error('昵称不能为空'))
      return
    }

    let database
    try {
      database = getDatabase()
    } catch (error) {
      reject(error)
      return
    }

    database.collection('users').doc(session.userId).update({
      data: {
        nickname: cleanNickname,
        updatedAt: database.serverDate(),
      },
    }).then(() => {
      const nextSession = Object.assign({}, session, {
        nickname: cleanNickname,
      })
      saveSession(nextSession)
      resolve(nextSession)
    }).catch(reject)
  })
}

function logout() {
  clearSession()
}

function describeError(error) {
  let message = ''
  if (error && error.errMsg) {
    message = error.errMsg
  } else if (error && error.message) {
    message = error.message
  } else if (typeof error === 'string') {
    message = error
  }

  if (!message) {
    return '登录失败，请稍后重试'
  }
  const lower = message.toLowerCase()
  if (lower.indexOf('cancel') > -1 || lower.indexOf('deny') > -1 || lower.indexOf('authorize') > -1) {
    return 'cancel'
  }
  if (lower.indexOf('collection') > -1 && lower.indexOf('not exist') > -1) {
    return '请先在云开发控制台创建 users 集合'
  }
  if (lower.indexOf('permission') > -1 || lower.indexOf('auth') > -1) {
    return 'users 集合权限不足，请设置为仅创建者可读写'
  }
  if (lower.indexOf('cloud') > -1 && lower.indexOf('init') > -1) {
    return '云开发初始化失败，请重新进入小程序'
  }
  return message.length > 80 ? message.slice(0, 80) : message
}

module.exports = {
  AUTH_KEY,
  getSession,
  isLoggedIn,
  login,
  updateNickname,
  logout,
  describeError,
}
