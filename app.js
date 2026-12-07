const cloudSync = require('./utils/cloud-sync')
const cloudPhoto = require('./utils/cloud-photo')
const cloudTypes = require('./utils/cloud-types')

App({
  globalData: {
    pendingDate: '',
    pendingPhoto: '',
  },

  onLaunch() {
    cloudSync.init()
    if (typeof wx.onNetworkStatusChange === 'function') {
      wx.onNetworkStatusChange((res) => {
        if (res.isConnected) {
          cloudSync.scheduleSync()
        }
      })
    }
  },

  onShow() {
    cloudSync.scheduleSync()
    cloudPhoto.scheduleBackup()
    cloudTypes.syncTypes()
      .catch(() => {})
  },
})
