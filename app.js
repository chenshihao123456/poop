const cloudSync = require('./utils/cloud-sync')
const cloudPhoto = require('./utils/cloud-photo')
const cloudRecords = require('./utils/cloud-records')
const theme = require('./utils/theme')

App({
  globalData: {
    pendingDate: '',
    pendingPhoto: '',
  },

  onLaunch() {
    theme.applyChrome(theme.getTheme())
    cloudSync.init()
    if (typeof wx.onNetworkStatusChange === 'function') {
      wx.onNetworkStatusChange((res) => {
        if (res.isConnected) {
          cloudRecords.syncAll().catch(() => {})
        }
      })
    }
  },

  onShow() {
    theme.applyChrome(theme.getTheme())
    cloudRecords.syncAll().catch(() => {})
    cloudPhoto.scheduleBackup()
  },
})
