const PROFILE_KEY = 'poop.profile.v1'
const DEFAULT_NICKNAME = '记录者'
const NICKNAME_LIMIT = 12

function normalizeNickname(value) {
  const nickname = typeof value === 'string' ? value.trim() : ''
  return (nickname || DEFAULT_NICKNAME).slice(0, NICKNAME_LIMIT)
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
  }
}

function saveProfile(patch) {
  const profile = Object.assign(loadProfile(), patch)
  profile.nickname = normalizeNickname(profile.nickname)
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

module.exports = {
  PROFILE_KEY,
  DEFAULT_NICKNAME,
  NICKNAME_LIMIT,
  loadProfile,
  saveProfile,
  getAvatarText,
}
