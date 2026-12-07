const PROFILE_KEY = 'poop.profile.v1'
const DEFAULT_NICKNAME = '记录者'
const NICKNAME_LIMIT = 12

function normalizeNickname(value) {
  const nickname = typeof value === 'string' ? value.trim() : ''
  return (nickname || DEFAULT_NICKNAME).slice(0, NICKNAME_LIMIT)
}

function normalizeAvatarPath(value) {
  return typeof value === 'string' ? value : ''
}

function normalizeWechatAvatarUrl(value) {
  if (typeof value !== 'string') {
    return ''
  }
  const url = value.trim()
  if (!url) {
    return ''
  }
  return url.indexOf('http://') === 0
    ? `https://${url.slice(7)}`
    : url
}

function normalizeBoolean(value) {
  return value === true
}

function normalizePhone(value) {
  return typeof value === 'string' ? value.trim().slice(0, 20) : ''
}

function normalizeAge(value) {
  const age = Number(value)
  return Number.isFinite(age) && age > 0 && age <= 120 ? Math.floor(age) : 0
}

function loadProfile() {
  let stored
  try {
    stored = wx.getStorageSync(PROFILE_KEY)
  } catch (error) {
    stored = null
  }
  return {
    nickname: normalizeNickname(stored && stored.nickname),
    avatarPath: normalizeAvatarPath(stored && stored.avatarPath),
    wechatAvatarUrl: normalizeWechatAvatarUrl(stored && stored.wechatAvatarUrl),
    wechatAvatarSuppressed: normalizeBoolean(stored && stored.wechatAvatarSuppressed),
    phone: normalizePhone(stored && stored.phone),
    age: normalizeAge(stored && stored.age),
  }
}

function saveProfile(patch) {
  const profile = Object.assign(loadProfile(), patch)
  profile.nickname = normalizeNickname(profile.nickname)
  profile.avatarPath = normalizeAvatarPath(profile.avatarPath)
  profile.wechatAvatarUrl = normalizeWechatAvatarUrl(profile.wechatAvatarUrl)
  profile.wechatAvatarSuppressed = normalizeBoolean(profile.wechatAvatarSuppressed)
  profile.phone = normalizePhone(profile.phone)
  profile.age = normalizeAge(profile.age)
  try {
    wx.setStorageSync(PROFILE_KEY, profile)
    return profile
  } catch (error) {
    wx.showToast({
      title: '保存失败，请重试',
      icon: 'none',
    })
    return null
  }
}

function getAvatarText(nickname) {
  const name = normalizeNickname(nickname)
  return name.charAt(0)
}

function maskPhone(phone) {
  const value = normalizePhone(phone)
  if (/^1\d{10}$/.test(value)) {
    return `${value.slice(0, 3)} **** ${value.slice(-4)}`
  }
  return value
}

module.exports = {
  PROFILE_KEY,
  DEFAULT_NICKNAME,
  NICKNAME_LIMIT,
  loadProfile,
  saveProfile,
  getAvatarText,
  maskPhone,
}
