const PROFILE_KEY = 'poop.profile.v1'
const DEFAULT_NICKNAME = '记录者'
const NICKNAME_LIMIT = 12
const SIGNATURE_LIMIT = 60
const EMAIL_LIMIT = 80
const GENDERS = ['male', 'female']
const GENDER_LABELS = {
  male: '男',
  female: '女',
}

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

function normalizeGender(value) {
  return GENDERS.indexOf(value) > -1 ? value : ''
}

function normalizeBirthMonth(value) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!/^\d{4}-\d{2}$/.test(text)) {
    return ''
  }
  const year = Number(text.slice(0, 4))
  const month = Number(text.slice(5, 7))
  if (year < 1900 || month < 1 || month > 12) {
    return ''
  }
  const now = new Date()
  const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  return text > current ? '' : text
}

function normalizeSignature(value) {
  return typeof value === 'string' ? value.trim().slice(0, SIGNATURE_LIMIT) : ''
}

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().slice(0, EMAIL_LIMIT) : ''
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
    birthMonth: normalizeBirthMonth(stored && stored.birthMonth),
    gender: normalizeGender(stored && stored.gender),
    signature: normalizeSignature(stored && stored.signature),
    email: normalizeEmail(stored && stored.email),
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
  profile.birthMonth = normalizeBirthMonth(profile.birthMonth)
  profile.gender = normalizeGender(profile.gender)
  profile.signature = normalizeSignature(profile.signature)
  profile.email = normalizeEmail(profile.email)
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
  SIGNATURE_LIMIT,
  EMAIL_LIMIT,
  GENDERS,
  GENDER_LABELS,
  loadProfile,
  saveProfile,
  getAvatarText,
  maskPhone,
}
