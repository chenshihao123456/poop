const {
  loadRecords,
  getStatusMeta,
} = require('../../utils/records')
const {
  WEEKDAYS,
  formatDate,
  parseDate,
  isValidDate,
  formatDateLabel,
} = require('../../utils/date')
const {
  buildCalendar,
  getMonthSummary,
  canGoToNextMonth,
} = require('../../utils/calendar')
const cloudSync = require('../../utils/cloud-sync')

Page({
  data: {
    weekdays: WEEKDAYS,
    today: '',
    year: 0,
    month: 0,
    monthNumber: 1,
    days: [],
    selectedDate: '',
    selectedLabel: '',
    selectedRecords: [],
    selectedEmpty: true,
    selectedSummary: '',
    stats: {
      monthCount: 0,
      monthDays: 0,
      totalCount: 0,
      totalDays: 0,
      todayCount: 0,
      streak: 0,
    },
    canGoNext: false,
  },

  onShow() {
    const app = getApp()
    let pendingDate = ''
    if (app && app.globalData && app.globalData.pendingDate) {
      pendingDate = app.globalData.pendingDate
      app.globalData.pendingDate = ''
    }
    this.refresh(pendingDate || this.data.selectedDate || formatDate(new Date()))
    cloudSync.scheduleSync()
  },

  refresh(dateStr) {
    const today = formatDate(new Date())
    let selected = dateStr
    if (!selected || !isValidDate(selected) || selected > today) {
      selected = today
    }

    const selectedDate = parseDate(selected)
    const year = selectedDate.getFullYear()
    const month = selectedDate.getMonth()
    const records = loadRecords()
    const stats = getMonthSummary(records, year, month, today)
    const selectedRecords = records
      .filter((record) => record.date === selected)
      .sort((a, b) => a.time.localeCompare(b.time))
      .map((record) => {
        const meta = getStatusMeta(record.status)
        return Object.assign({}, record, {
          statusLabel: meta.label,
          statusEmoji: meta.emoji,
        })
      })

    this.setData({
      today,
      year,
      month,
      monthNumber: month + 1,
      days: buildCalendar({
        year,
        month,
        records,
        selectedDate: selected,
        today,
      }),
      selectedDate: selected,
      selectedLabel: formatDateLabel(selected, today),
      selectedRecords,
      selectedEmpty: selectedRecords.length === 0,
      selectedSummary: selectedRecords.length
        ? `${selectedRecords.length} 次记录`
        : '还没有打卡记录',
      stats,
      canGoNext: canGoToNextMonth(year, month, today),
    })
  },

  shiftMonth(delta) {
    const base = parseDate(this.data.selectedDate)
    const target = new Date(base.getFullYear(), base.getMonth() + delta, 1)
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
    const day = Math.min(base.getDate(), lastDay)
    const nextDate = formatDate(new Date(target.getFullYear(), target.getMonth(), day))
    if (nextDate > formatDate(new Date())) {
      this.goToday()
      return
    }
    this.refresh(nextDate)
  },

  onPrevMonth() {
    this.shiftMonth(-1)
  },

  onNextMonth() {
    if (!this.data.canGoNext) {
      wx.showToast({
        title: '已经到本月啦',
        icon: 'none',
      })
      return
    }
    this.shiftMonth(1)
  },

  goToday() {
    this.refresh(formatDate(new Date()))
  },

  onSelectDay(event) {
    const date = event.currentTarget.dataset.date
    if (date > formatDate(new Date())) {
      wx.showToast({
        title: '还没到这一天呢',
        icon: 'none',
      })
      return
    }
    if (date === this.data.selectedDate) {
      return
    }
    this.refresh(date)
  },

  addSelected() {
    wx.navigateTo({
      url: `/pages/record/record?date=${this.data.selectedDate}`,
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
