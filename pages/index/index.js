const {
  loadRecords,
  loadTypes,
  getTypeById,
  getRecordSummary,
  addRecord,
  removeRecord,
} = require('../../utils/records')
const {
  formatDate,
  formatTime,
  parseDate,
  formatTodayPill,
  formatShortDateLabel,
} = require('../../utils/date')
const { getMonthSummary } = require('../../utils/calendar')
const cloudRecords = require('../../utils/cloud-records')
const { getOrderedTypes } = require('../../utils/home-types')
const {
  loadSelectedTypeId,
  saveSelectedTypeId,
} = require('../../utils/preferences')
const theme = require('../../utils/theme')

Page({
  data: {
    theme: theme.getTheme(),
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
      metric: null,
    },
    selectedTodayCount: 0,
    heroTitle: '',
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
    const currentTheme = theme.getTheme()
    theme.applyChrome(currentTheme)
    if (currentTheme !== this.data.theme) {
      this.setData({ theme: currentTheme })
    }
    const app = getApp()
    if (app && app.globalData) {
      app.globalData.pendingDate = ''
    }
    this.refresh()
    cloudRecords.syncAll()
      .then((result) => {
        if (result && result.enabled) {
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
    const homeTypes = getOrderedTypes(types)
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
      : `今天，打卡${typeName}了吗？`

    this.setData({
      today,
      todayPill: formatTodayPill(today),
      stats,
      homeTypes,
      selectedTypeId,
      selectedType,
      selectedTodayCount,
      heroTitle,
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
    if (type.metric) {
      this.openDetailRecord()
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

  openDetailRecord() {
    const app = getApp()
    if (app && app.globalData) {
      app.globalData.pendingPhoto = ''
    }
    wx.navigateTo({
      url: `/pages/record/record?date=${formatDate(new Date())}&typeId=${encodeURIComponent(this.data.selectedTypeId)}`,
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

  onDeleteRecord(event) {
    const id = event.detail && event.detail.id
    if (!id) {
      return
    }
    wx.showModal({
      title: '删除记录',
      content: '删除后该记录和照片会一并删除，且不可恢复。确定删除吗？',
      confirmText: '删除',
      confirmColor: '#B05C45',
      success: (res) => {
        if (!res.confirm) {
          return
        }
        if (!removeRecord(id)) {
          wx.showToast({
            title: '删除失败，请重试',
            icon: 'none',
          })
          return
        }
        this.refresh()
        wx.showToast({
          title: '已删除',
          icon: 'success',
        })
      },
    })
  },
})
