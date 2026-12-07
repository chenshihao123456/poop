const {
  loadRecords,
  loadTypes,
  getTypeById,
  getRecordSummary,
  addRecord,
} = require('../../utils/records')
const {
  formatDate,
  formatTime,
  parseDate,
  formatTodayPill,
  formatShortDateLabel,
} = require('../../utils/date')
const {
  getMonthSummary,
} = require('../../utils/calendar')
const { choosePhoto } = require('../../utils/photo')
const cloudTypes = require('../../utils/cloud-types')
const { getHomeTypes } = require('../../utils/home-types')
const {
  loadSelectedTypeId,
  saveSelectedTypeId,
} = require('../../utils/preferences')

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
    homeTypes: [],
    selectedTypeId: 'sys_exercise',
    selectedType: {
      name: '运动',
      icon: '🏃',
      color: '#D08B43',
    },
    selectedTodayCount: 0,
    heroTitle: '',
    heroSub: '',
    quickTip: '快速记录按当前类型保存 · 拍照记录可补充照片',
    recentRecords: [],
    recentEmpty: true,
    recentCount: 0,
  },

  onLoad() {
    const savedTypeId = loadSelectedTypeId()
    if (savedTypeId) {
      this.setData({ selectedTypeId: savedTypeId })
    }
  },

  onShow() {
    const app = getApp()
    if (app && app.globalData) {
      app.globalData.pendingDate = ''
    }
    this.refresh()
    cloudTypes.syncTypes()
      .then((result) => {
        if (result && result.pulled > 0) {
          this.refresh()
        }
      })
      .catch(() => {})
  },

  refresh() {
    const today = formatDate(new Date())
    const todayDate = parseDate(today)
    const records = loadRecords()
    const types = loadTypes()
    const homeTypes = getHomeTypes(types)
    const selectedType = homeTypes.find((type) => type.id === this.data.selectedTypeId)
      || homeTypes[0]
      || null
    const selectedTypeId = selectedType ? selectedType.id : ''
    const stats = getMonthSummary(
      records,
      todayDate.getFullYear(),
      todayDate.getMonth(),
      today,
    )

    const selectedRecords = selectedType
      ? records.filter((record) => record.typeId === selectedType.id)
      : []
    const selectedTodayCount = selectedRecords.filter((record) => record.date === today).length

    const recentRecords = records
      .slice()
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
      .slice(0, 5)
      .map((record) => Object.assign({}, record, {
        summary: getRecordSummary(record),
        dateLabel: formatShortDateLabel(record.date, today),
      }))

    const typeName = selectedType ? selectedType.name : '打卡'
    if (selectedTypeId) {
      saveSelectedTypeId(selectedTypeId)
    }
    const heroTitle = selectedTodayCount > 0
      ? `今天已记录 ${selectedTodayCount} 次${typeName}`
      : `今天，${typeName}了吗？`
    const heroSub = selectedTodayCount > 0
      ? '每一次记录，都是在照顾自己'
      : `记下${typeName}的状态，也记下今天`

    this.setData({
      today,
      todayPill: formatTodayPill(today),
      stats,
      homeTypes,
      selectedTypeId,
      selectedType,
      selectedTodayCount,
      heroTitle,
      heroSub,
      quickTip: '快速记录按当前类型保存 · 拍照记录可补充照片',
      recentRecords,
      recentEmpty: recentRecords.length === 0,
      recentCount: records.length,
    })
  },

  onSelectType(event) {
    const typeId = event.currentTarget.dataset.typeId
    if (!typeId || typeId === this.data.selectedTypeId) {
      return
    }
    this.setData({ selectedTypeId: typeId })
    saveSelectedTypeId(typeId)
    this.refresh()
  },

  addToday() {
    if (this.quickSaving) {
      return
    }
    const type = getTypeById(this.data.selectedTypeId)
    if (!type) {
      return
    }
    this.quickSaving = true

    const record = addRecord({
      date: formatDate(new Date()),
      time: formatTime(new Date()),
      typeId: type.id,
      status: 'normal',
      note: '',
    })

    if (!record) {
      this.quickSaving = false
      return
    }

    this.refresh()
    wx.showToast({
      title: `已记录${type.name}`,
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
          url: `/pages/record/record?date=${formatDate(new Date())}&typeId=${encodeURIComponent(this.data.selectedTypeId)}`,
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
