const care = require('../../utils/care')
const { STATUS_OPTIONS } = require('../../utils/records')
const {
  formatDate,
  formatTime,
} = require('../../utils/date')

const STATUS_CARDS = STATUS_OPTIONS.map((item, index) => Object.assign({}, item, {
  isLast: index === STATUS_OPTIONS.length - 1,
}))

Page({
  data: {
    token: '',
    loading: true,
    accepted: false,
    ownerName: '',
    linkId: '',
    error: '',
    today: '',
    date: '',
    time: '',
    status: 'smooth',
    note: '',
    maxNote: 60,
    statusOptions: STATUS_CARDS,
    saving: false,
    isRoot: false,
  },

  onLoad(options) {
    const token = options && options.token
      ? decodeURIComponent(options.token)
      : ''
    const now = new Date()
    const today = formatDate(now)
    const isRoot = typeof getCurrentPages === 'function'
      && getCurrentPages().length <= 1

    this.setData({
      token,
      today,
      date: today,
      time: formatTime(now),
      isRoot,
    })

    if (!token) {
      this.setData({
        loading: false,
        error: '邀请链接不完整，请让家人重新分享',
      })
      return
    }

    this.acceptInvite()
  },

  acceptInvite() {
    this.setData({
      loading: true,
      error: '',
    })
    care.acceptInvite(this.data.token)
      .then((result) => {
        this.setData({
          loading: false,
          accepted: true,
          ownerName: result.ownerName || '朋友',
          linkId: result.linkId,
        })
      })
      .catch((error) => {
        this.setData({
          loading: false,
          accepted: false,
          error: (error && error.message) || '邀请确认失败，请让家人重新分享',
        })
      })
  },

  onDateChange(event) {
    this.setData({
      date: event.detail.value,
    })
  },

  onTimeChange(event) {
    this.setData({
      time: event.detail.value,
    })
  },

  onSelectStatus(event) {
    this.setData({
      status: event.currentTarget.dataset.value,
    })
  },

  onNoteInput(event) {
    this.setData({
      note: event.detail.value,
    })
  },

  onGoHome() {
    wx.switchTab({
      url: '/pages/index/index',
    })
  },

  onSave() {
    if (this.data.saving || !this.data.linkId) {
      return
    }
    if (!this.data.date) {
      wx.showToast({
        title: '请选择日期',
        icon: 'none',
      })
      return
    }
    if (!this.data.time) {
      wx.showToast({
        title: '请选择时间',
        icon: 'none',
      })
      return
    }

    this.setData({ saving: true })
    care.addRecordForOwner({
      linkId: this.data.linkId,
      date: this.data.date,
      time: this.data.time,
      status: this.data.status,
      note: (this.data.note || '').trim(),
    })
      .then(() => {
        this.setData({
          saving: false,
          note: '',
          time: formatTime(new Date()),
        })
        wx.showToast({
          title: '已记录',
          icon: 'success',
        })
      })
      .catch((error) => {
        this.setData({ saving: false })
        wx.showModal({
          title: '记录失败',
          content: (error && error.message) || '请稍后重试',
          showCancel: false,
        })
      })
  },
})
