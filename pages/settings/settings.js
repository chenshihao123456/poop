const {
  loadCalendarShowAll,
  saveCalendarShowAll,
} = require('../../utils/preferences')
const theme = require('../../utils/theme')

Page({
  data: {
    theme: theme.getTheme(),
    showAllCalendarTypes: false,
  },

  onShow() {
    const currentTheme = theme.getTheme()
    theme.applyChrome(currentTheme)
    this.setData({
      theme: currentTheme,
      showAllCalendarTypes: loadCalendarShowAll(),
    })
  },

  onCalendarShowAllChange(event) {
    const value = event.detail.value === true
    saveCalendarShowAll(value)
    this.setData({
      showAllCalendarTypes: value,
    })
  },

  onGoPersonalInfo() {
    wx.navigateTo({
      url: '/pages/personal-info/personal-info',
    })
  },

  onThemeChange(event) {
    const nextTheme = event.currentTarget.dataset.theme
    if (nextTheme === this.data.theme) {
      return
    }
    const applied = theme.setTheme(nextTheme)
    this.setData({
      theme: applied,
    })
    wx.showToast({
      title: applied === 'dark' ? '已切换深色' : '已切换浅色',
      icon: 'none',
    })
  },
})
