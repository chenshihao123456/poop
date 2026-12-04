const {
  loadRecords,
  getStatusMeta,
  addRecord,
  getCurrentRecordDefaults,
} = require('../../utils/records')
const {
  formatDate,
  parseDate,
  formatTodayPill,
  formatShortDateLabel,
} = require('../../utils/date')
const {
  getMonthSummary,
} = require('../../utils/calendar')
const { choosePhoto } = require('../../utils/photo')

Page({
  data: {
    today: '',
    todayPill: '',
    stats: {
      monthCount: 0,
      monthDays: 0,
      totalCount: 0,
      totalDays: 0,
      todayCount: 0,
      streak: 0,
    },
    heroTitle: '',
    heroSub: '',
    recentRecords: [],
    recentEmpty: true,
    recentCount: 0,
  },

  onShow() {
    const app = getApp()
    if (app && app.globalData) {
      app.globalData.pendingDate = ''
    }
    this.refresh()
  },

  refresh() {
    const today = formatDate(new Date())
    const todayDate = parseDate(today)
    const records = loadRecords()
    const stats = getMonthSummary(
      records,
      todayDate.getFullYear(),
      todayDate.getMonth(),
      today,
    )

    const recentRecords = records
      .slice()
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
      .slice(0, 5)
      .map((record) => {
        const meta = getStatusMeta(record.status)
        return Object.assign({}, record, {
          statusLabel: meta.label,
          statusEmoji: meta.emoji,
          dateLabel: formatShortDateLabel(record.date, today),
        })
      })

    const hasTodayRecord = stats.todayCount > 0
    const heroTitle = hasTodayRecord
      ? `今天已完成 ${stats.todayCount} 次打卡`
      : '今天，打卡了吗？'
    const heroSub = hasTodayRecord
      ? '每一次记录，都是对身体的回应'
      : '留意身体的信号，从一次记录开始'

    this.setData({
      today,
      todayPill: formatTodayPill(today),
      stats,
      heroTitle,
      heroSub,
      recentRecords,
      recentEmpty: recentRecords.length === 0,
      recentCount: records.length,
    })
  },

  addToday() {
    if (this.quickSaving) {
      return
    }
    this.quickSaving = true

    const defaults = getCurrentRecordDefaults()
    const record = addRecord({
      date: defaults.date,
      time: defaults.time,
      status: 'normal',
      note: '',
    })

    if (!record) {
      this.quickSaving = false
      return
    }

    this.refresh()
    wx.showToast({
      title: '已保存到本机',
      icon: 'success',
      duration: 1200,
    })
    setTimeout(() => {
      this.quickSaving = false
    }, 600)
  },

  addTodayPhoto() {
    if (this.photoPicking) {
      return
    }
    this.photoPicking = true

    choosePhoto()
      .then((tempFilePath) => {
        this.photoPicking = false
        const app = getApp()
        if (app && app.globalData) {
          app.globalData.pendingPhoto = tempFilePath
        }
        wx.navigateTo({
          url: `/pages/record/record?date=${formatDate(new Date())}`,
          fail: () => {
            if (app && app.globalData) {
              app.globalData.pendingPhoto = ''
            }
          },
        })
      })
      .catch((error) => {
        this.photoPicking = false
        const message = error && error.errMsg ? error.errMsg : ''
        if (message.indexOf('cancel') > -1) {
          return
        }
        wx.showToast({
          title: '未能获取照片',
          icon: 'none',
        })
      })
  },

  onGoCalendar() {
    wx.switchTab({
      url: '/pages/calendar/calendar',
    })
  },

  onEditRecord(event) {
    const id = event.detail && event.detail.id
    if (!id) {
      return
    }
    wx.navigateTo({
      url: `/pages/record/record?id=${id}`,
    })
  },
})
