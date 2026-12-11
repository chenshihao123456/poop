const STORAGE_KEY = 'checkin.theme.v1'
const LIGHT = 'light'
const DARK = 'dark'
const listeners = []

function normalize(value) {
  return value === DARK ? DARK : LIGHT
}

function getTheme() {
  try {
    return normalize(wx.getStorageSync(STORAGE_KEY))
  } catch (error) {
    return LIGHT
  }
}

function getChrome(theme) {
  const dark = normalize(theme) === DARK
  return {
    background: dark ? '#171614' : '#F8F4EC',
    color: dark ? '#F2EBDD' : '#2C2923',
    frontColor: dark ? '#ffffff' : '#000000',
    tabColor: dark ? '#938875' : '#8C8172',
    tabSelectedColor: dark ? '#F0B45E' : '#D08B43',
    tabBackground: dark ? '#171614' : '#FFFCF6',
    tabBorder: dark ? 'white' : 'black',
  }
}

function applyChrome(theme) {
  const next = normalize(theme)
  const chrome = getChrome(next)
  if (typeof wx.setNavigationBarColor === 'function') {
    wx.setNavigationBarColor({
      frontColor: chrome.frontColor,
      backgroundColor: chrome.background,
      animation: { duration: 0 },
      fail: () => {},
    })
  }
  if (typeof wx.setBackgroundColor === 'function') {
    wx.setBackgroundColor({
      backgroundColor: chrome.background,
      backgroundColorTop: chrome.background,
      backgroundColorBottom: chrome.background,
      fail: () => {},
    })
  }
  if (typeof wx.setBackgroundTextStyle === 'function') {
    wx.setBackgroundTextStyle({
      textStyle: normalize(theme) === DARK ? 'light' : 'dark',
      fail: () => {},
    })
  }
  if (typeof wx.setTabBarStyle === 'function') {
    wx.setTabBarStyle({
      color: chrome.tabColor,
      selectedColor: chrome.tabSelectedColor,
      backgroundColor: chrome.tabBackground,
      borderStyle: chrome.tabBorder,
      fail: () => {},
    })
  }
  return chrome
}

function setTheme(value) {
  const next = normalize(value)
  try {
    wx.setStorageSync(STORAGE_KEY, next)
  } catch (error) {
    // 存储失败时仍应用当前页面主题。
  }
  applyChrome(next)
  listeners.slice().forEach((listener) => {
    try {
      listener(next)
    } catch (error) {
      // 单个订阅失败不影响其他页面。
    }
  })
  return next
}

function subscribe(listener) {
  if (typeof listener !== 'function') {
    return () => {}
  }
  listeners.push(listener)
  return () => {
    const index = listeners.indexOf(listener)
    if (index > -1) {
      listeners.splice(index, 1)
    }
  }
}

module.exports = {
  STORAGE_KEY,
  LIGHT,
  DARK,
  getTheme,
  getChrome,
  applyChrome,
  setTheme,
  subscribe,
}
