const cloudSync = require('../../utils/cloud-sync')
const cloudPhoto = require('../../utils/cloud-photo')
const cloudRecords = require('../../utils/cloud-records')
const { formatDateTime } = require('../../utils/date')

Component({
  properties: {
    theme: {
      type: String,
      value: 'light',
    },
  },

  data: {
    sync: {
      configured: false,
      consent: false,
      cloudReady: false,
      syncing: false,
      pendingCount: 0,
      lastSyncAt: 0,
      lastError: '',
      title: '云端同步',
      desc: '记录先保存在本机',
      actionLabel: '同步',
      stateClass: 'is-off',
    },
  },

  lifetimes: {
    attached() {
      this.unsubscribeSync = cloudSync.subscribe((state) => {
        this.applySyncState(state)
      })
      cloudRecords.syncAll().catch(() => {})
      cloudPhoto.scheduleBackup()
    },

    detached() {
      if (this.unsubscribeSync) {
        this.unsubscribeSync()
        this.unsubscribeSync = null
      }
    },
  },

  pageLifetimes: {
    show() {
      this.applySyncState(cloudSync.getState())
      cloudRecords.syncAll().catch(() => {})
      cloudPhoto.scheduleBackup()
    },
  },

  methods: {
    applySyncState(state) {
      let title = '云端同步'
      let desc = '记录先保存在本机'
      let actionLabel = '同步'
      let stateClass = 'is-off'

      if (!state.configured) {
        title = '云端同步未配置'
        desc = '填写云环境 ID 后可开启同步'
        actionLabel = '查看说明'
      } else if (!state.cloudReady) {
        title = '云开发初始化失败'
        desc = state.lastError || '请检查云环境配置'
        actionLabel = '重试'
        stateClass = 'is-error'
      } else if (!state.consent) {
        title = '开启云端同步'
        desc = '当前仅保存在本机，开启后可同步'
        actionLabel = '去开启'
      } else if (state.syncing) {
        title = '正在同步到云端…'
        desc = state.pendingCount > 0
          ? `待同步 ${state.pendingCount} 条记录`
          : '正在同步最后一批记录'
        actionLabel = '同步中'
        stateClass = 'is-syncing'
      } else if (state.lastError) {
        const errorText = String(state.lastError || '网络或云环境异常')
        title = '同步未完成'
        desc = errorText.length > 28
          ? '网络或云环境异常，请稍后重试'
          : errorText
        actionLabel = '重试'
        stateClass = 'is-error'
      } else if (state.pendingCount > 0) {
        title = `${state.pendingCount} 条记录待同步`
        desc = '本地已保存，联网后会自动重试'
        actionLabel = '立即同步'
        stateClass = 'is-pending'
      } else {
        title = '已同步到云端'
        desc = state.lastSyncAt
          ? `上次同步 ${formatDateTime(state.lastSyncAt)}`
          : '本地记录与云端一致'
        actionLabel = '立即同步'
        stateClass = 'is-ok'
      }

      this.setData({
        sync: {
          configured: state.configured,
          consent: state.consent,
          cloudReady: state.cloudReady,
          syncing: state.syncing,
          pendingCount: state.pendingCount,
          lastSyncAt: state.lastSyncAt,
          lastError: state.lastError,
          title,
          desc,
          actionLabel,
          stateClass,
        },
      })
    },

    onSyncTap() {
      const state = cloudSync.getState()

      if (!state.configured) {
        wx.showModal({
          title: '配置云开发',
          content: '请先在 config/cloud.js 填写云环境 ID，并在开发者工具中创建 records 集合、部署 syncRecords 云函数。',
          showCancel: false,
        })
        return
      }

      if (!state.cloudReady) {
        cloudSync.init(true)
        const nextState = cloudSync.getState()
        this.applySyncState(nextState)
        if (nextState.cloudReady) {
          cloudRecords.syncAll().catch(() => {})
        }
        return
      }

      if (!state.consent) {
        wx.showModal({
          title: '开启云端同步',
          content: '将把本机打卡记录、自定义类型和已添加的照片同步到微信云开发。开启后会在联网时自动双向同步。',
          confirmText: '开启',
          success: (res) => {
            if (!res.confirm) {
              return
            }
            cloudSync.grantConsent()
            this.applySyncState(cloudSync.getState())
            cloudPhoto.scheduleBackup(0)
            cloudRecords.syncAll()
              .then(() => {
                const nextState = cloudSync.getState()
                if (nextState.lastError) {
                  this.showSyncError(new Error(nextState.lastError))
                }
              })
              .catch((error) => {
                this.showSyncError(error)
              })
          },
        })
        return
      }

      if (state.syncing) {
        return
      }

      cloudPhoto.scheduleBackup(0)
      cloudRecords.syncAll()
        .then(() => {
          const nextState = cloudSync.getState()
          if (nextState.lastError) {
            this.showSyncError(new Error(nextState.lastError))
          }
        })
        .catch((error) => {
          this.showSyncError(error)
        })
    },

    showSyncError(error) {
      const state = cloudSync.getState()
      let detail = state.lastError || ''
      if (!detail && error) {
        detail = error.errMsg || error.message || ''
      }
      if (!detail) {
        detail = '请检查云环境和云函数配置'
      }
      wx.showModal({
        title: '同步失败',
        content: `${String(detail)}\n\n控制台可查看详细日志；请检查 records 集合、syncRecords 云函数部署和云函数日志。`,
        showCancel: false,
      })
    },
  },
})
