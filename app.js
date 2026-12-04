const cloudSync = require('./utils/cloud-sync')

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
  },
})
