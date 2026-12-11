const {
  loadRecords,
  getRecordSummary,
  getTypeById,
  removeRecord,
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
const cloudRecords = require('../../utils/cloud-records')
const cloudPhoto = require('../../utils/cloud-photo')
const {
  loadSelectedTypeId,
  loadCalendarShowAll,
} = require('../../utils/preferences')
const theme = require('../../utils/theme')

Page({
  data: {
    theme: theme.getTheme(),
    weekdays: WEEKDAYS,
    today: '',
    year: 0,
    month: 0,
    monthNumber: 1,
    days: [],
    selectedDate: '',
    selectedLabel: '',
    selectedRecords: [],
    previewRecords: [],
    photoEntryTitle: '同类型照片',
    photoEntryCount: 0,
    photoEntryRecords: [],
    photoGalleryVisible: false,
    photoGalleryTitle: '',
    photoGalleryCount: 0,
    photoGalleryItems: [],
    photoGalleryRecords: [],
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
    showAllTypes: false,
    filterName: '运动',
    filterIcon: '🏃',
    filterColor: '#D08B43',
  },

  onShow() {
    const currentTheme = theme.getTheme()
    theme.applyChrome(currentTheme)
    if (currentTheme !== this.data.theme) {
      this.setData({ theme: currentTheme })
    }
    const app = getApp()
    let pendingDate = ''
    if (app && app.globalData && app.globalData.pendingDate) {
      pendingDate = app.globalData.pendingDate
      app.globalData.pendingDate = ''
    }
    const selectedTypeId = loadSelectedTypeId() || 'sys_exercise'
    const currentType = getTypeById(selectedTypeId) || getTypeById('sys_exercise')
    this.currentType = currentType
    this.showAllTypes = loadCalendarShowAll()
    this.setData({
      showAllTypes: this.showAllTypes,
      filterName: currentType ? currentType.name : '运动',
      filterIcon: currentType ? currentType.icon : '🏃',
      filterColor: currentType ? currentType.color : '#D08B43',
    })
    const targetDate = pendingDate || this.data.selectedDate || formatDate(new Date())
    this.refresh(targetDate)
    cloudRecords.syncAll()
      .then((result) => {
        if (result && result.enabled) {
          this.refresh(this.data.selectedDate || targetDate)
        }
      })
      .catch(() => {})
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
    const allRecords = loadRecords()
    const records = this.showAllTypes
      ? allRecords
      : allRecords.filter((record) => (
        record.typeId === (this.currentType && this.currentType.id)
      ))
    const stats = getMonthSummary(records, year, month, today)
    const selectedRecords = records
      .filter((record) => record.date === selected)
      .sort((a, b) => a.time.localeCompare(b.time))
      .map((record) => Object.assign({}, record, {
        summary: getRecordSummary(record),
      }))
    const previewRecords = records
      .filter((record) => record.photo || record.photoFileId)
      .slice()
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    const photoTypeId = this.currentType && this.currentType.id
    const photoEntryRecords = photoTypeId
      ? previewRecords
        .filter((record) => record.typeId === photoTypeId)
        .slice()
        .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
      : []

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
      previewRecords,
      photoEntryTitle: `${this.currentType ? this.currentType.name : '同类型'}照片`,
      photoEntryCount: photoEntryRecords.length,
      photoEntryRecords,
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
    let url = `/pages/record/record?date=${this.data.selectedDate}`
    if (!this.showAllTypes && this.currentType) {
      url += `&typeId=${encodeURIComponent(this.currentType.id)}`
    }
    wx.navigateTo({ url })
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
    const record = this.data.selectedRecords.find((item) => item.id === id)
    wx.showModal({
      title: '删除记录',
      content: record && record.photo
        ? '删除后该记录和照片会一并删除，且不可恢复。确定删除吗？'
        : '删除后不可恢复，确定删除吗？',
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
        this.refresh(this.data.selectedDate)
        wx.showToast({
          title: '已删除',
          icon: 'success',
        })
      },
    })
  },

  onOpenPhotoGallery() {
    const records = this.data.photoEntryRecords
    if (!records.length) {
      wx.showToast({
        title: '当前类型还没有照片',
        icon: 'none',
      })
      return
    }
    const items = records.map((record) => ({
      id: record.id,
      localThumb: record.photo || '',
      cloudThumb: record.photoFileId || '',
      thumb: record.photo || record.photoFileId || '',
      dateLabel: record.date,
      time: record.time,
    }))
    this.setData({
      photoGalleryVisible: true,
      photoGalleryTitle: this.data.photoEntryTitle,
      photoGalleryCount: items.length,
      photoGalleryItems: items,
      photoGalleryRecords: records,
    })
  },

  closePhotoGallery() {
    this.setData({
      photoGalleryVisible: false,
      photoGalleryItems: [],
      photoGalleryRecords: [],
    })
  },

  onGalleryThumbError(event) {
    const index = Number(event.currentTarget.dataset.index)
    const items = this.data.photoGalleryItems.slice()
    const item = items[index]
    if (!item || !item.cloudThumb || item.thumb === item.cloudThumb) {
      return
    }
    item.thumb = item.cloudThumb
    this.setData({ photoGalleryItems: items })
  },

  onOpenGalleryPhoto(event) {
    const index = Number(event.currentTarget.dataset.index)
    const record = this.data.photoGalleryRecords[index]
    if (!record) {
      return
    }
    cloudPhoto.previewRecordList(this.data.photoGalleryRecords, record)
  },

  noop() {},
})
