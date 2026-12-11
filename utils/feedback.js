const cloudSync = require('./cloud-sync')

const DRAFT_KEY = 'checkin.feedback.draft.v1'
const APP_VERSION = '1.0.64'
const MAX_LENGTH = 500

function loadDraft() {
  try {
    const value = wx.getStorageSync(DRAFT_KEY)
    return typeof value === 'string' ? value.slice(0, MAX_LENGTH) : ''
  } catch (error) {
    return ''
  }
}

function saveDraft(content) {
  try {
    const value = String(content || '').slice(0, MAX_LENGTH)
    if (value) {
      wx.setStorageSync(DRAFT_KEY, value)
    } else {
      wx.removeStorageSync(DRAFT_KEY)
    }
    return true
  } catch (error) {
    return false
  }
}

function clearDraft() {
  try {
    wx.removeStorageSync(DRAFT_KEY)
  } catch (error) {
    // 忽略草稿清理失败。
  }
}

function getPlatform() {
  try {
    if (typeof wx.getDeviceInfo === 'function') {
      return wx.getDeviceInfo().platform || ''
    }
    return wx.getSystemInfoSync().platform || ''
  } catch (error) {
    return ''
  }
}

function submitFeedback(content, theme) {
  const text = String(content || '').trim()
  if (!text) {
    return Promise.reject(new Error('请填写反馈内容'))
  }
  if (!wx.cloud || typeof wx.cloud.database !== 'function') {
    return Promise.reject(new Error('反馈通道暂未配置'))
  }
  try {
    const state = cloudSync.getState()
    if (!state.configured || !state.cloudReady) {
      return Promise.reject(new Error('反馈通道暂未配置'))
    }
  } catch (error) {
    return Promise.reject(new Error('反馈通道暂未配置'))
  }

  const database = wx.cloud.database()
  return new Promise((resolve, reject) => {
    database.collection('feedback').add({
      data: {
        content: text.slice(0, MAX_LENGTH),
        appVersion: APP_VERSION,
        platform: getPlatform(),
        theme: theme === 'dark' ? 'dark' : 'light',
        source: 'profile',
        status: 'new',
        createdAt: database.serverDate(),
        updatedAt: database.serverDate(),
      },
      success: resolve,
      fail: reject,
    })
  })
}

module.exports = {
  DRAFT_KEY,
  MAX_LENGTH,
  APP_VERSION,
  loadDraft,
  saveDraft,
  clearDraft,
  submitFeedback,
}
