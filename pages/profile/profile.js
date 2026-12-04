const { loadRecords } = require('../../utils/records')
const {
  formatDate,
  parseDate,
} = require('../../utils/date')
const { getMonthSummary } = require('../../utils/calendar')
const {
  loadProfile,
  saveProfile,
  getAvatarText,
  NICKNAME_LIMIT,
} = require('../../utils/profile')
const auth = require('../../utils/auth')

function formatStartDate(dateStr) {
  const date = parseDate(dateStr)
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
}

Page({
  data: {
    profile: {
      nickname: '记录者',
    },
    avatarText: '记',
    profileSub: '记录身体的每一次信号',
    editingName: false,
    draftName: '',
    nameLimit: NICKNAME_LIMIT,
    auth: {
      loggedIn: false,
      nickname: '',
      avatarUrl: '',
    },
    stats: {
      totalDays: 0,
      totalCount: 0,
      streak: 0,
      monthCount: 0,
      photoCount: 0,
    },
  },

  onShow() {
    this.loadProfileData()
    this.loadAuth()
    this.refreshStats()
  },

  loadProfileData() {
    const profile = loadProfile()
    this.setData({
      profile,
      avatarText: getAvatarText(profile.nickname),
    })
  },

  loadAuth() {
    const session = auth.getSession()
    if (!session) {
      this.setData({
        auth: {
          loggedIn: false,
          nickname: '',
          avatarUrl: '',
        },
      })
      return
    }
    this.setData({
      auth: {
        loggedIn: true,
        nickname: session.nickname,
        avatarUrl: session.avatarUrl,
      },
      profile: {
        nickname: session.nickname,
      },
      avatarText: getAvatarText(session.nickname),
    })
  },

  refreshStats() {
    const records = loadRecords()
    const today = formatDate(new Date())
    const todayDate = parseDate(today)
    const summary = getMonthSummary(
      records,
      todayDate.getFullYear(),
      todayDate.getMonth(),
      today,
    )
    const photoCount = records.filter((record) => record.photo).length
    const startDate = records.reduce((earliest, record) => {
      if (!earliest || record.date < earliest) {
        return record.date
      }
      return earliest
    }, '')

    this.setData({
      stats: {
        totalDays: summary.totalDays,
        totalCount: summary.totalCount,
        streak: summary.streak,
        monthCount: summary.monthCount,
        photoCount,
      },
      profileSub: startDate
        ? `从 ${formatStartDate(startDate)} 开始记录`
        : '记录身体的每一次信号',
    })
  },

  onEditName() {
    this.setData({
      editingName: true,
      draftName: this.data.profile.nickname,
    })
  },

  onNameInput(event) {
    this.setData({
      draftName: event.detail.value,
    })
  },

  onSaveName() {
    const nickname = (this.data.draftName || '').trim()
    if (!nickname) {
      wx.showToast({
        title: '昵称不能为空',
        icon: 'none',
      })
      return
    }

    if (this.data.auth.loggedIn) {
      if (this.savingName) {
        return
      }
      this.savingName = true
      wx.showLoading({
        title: '保存中',
        mask: true,
      })
      auth.updateNickname(nickname)
        .then((session) => {
          this.savingName = false
          wx.hideLoading()
          const profile = saveProfile({ nickname: session.nickname }) || {
            nickname: session.nickname,
          }
          this.setData({
            profile,
            avatarText: getAvatarText(session.nickname),
            auth: Object.assign({}, this.data.auth, {
              nickname: session.nickname,
            }),
            editingName: false,
            draftName: session.nickname,
          })
          wx.showToast({
            title: '昵称已更新',
            icon: 'none',
          })
        })
        .catch((error) => {
          this.savingName = false
          wx.hideLoading()
          wx.showModal({
            title: '保存失败',
            content: auth.describeError(error),
            showCancel: false,
          })
        })
      return
    }

    const profile = saveProfile({ nickname })
    if (!profile) {
      return
    }
    this.setData({
      profile,
      avatarText: getAvatarText(profile.nickname),
      editingName: false,
      draftName: profile.nickname,
    })
    wx.showToast({
      title: '昵称已更新',
      icon: 'none',
    })
  },

  onLogin() {
    if (this.loggingIn) {
      return
    }
    this.loggingIn = true
    wx.showLoading({
      title: '登录中',
      mask: true,
    })

    auth.login(this.data.profile.nickname)
      .then((session) => {
        this.loggingIn = false
        wx.hideLoading()
        const profile = saveProfile({ nickname: session.nickname }) || {
          nickname: session.nickname,
        }
        this.setData({
          profile,
          avatarText: getAvatarText(session.nickname),
          auth: {
            loggedIn: true,
            nickname: session.nickname,
            avatarUrl: session.avatarUrl,
          },
          editingName: false,
          draftName: session.nickname,
        })
        wx.showToast({
          title: '登录成功',
          icon: 'success',
        })
      })
      .catch((error) => {
        this.loggingIn = false
        wx.hideLoading()
        const message = auth.describeError(error)
        if (message === 'cancel') {
          return
        }
        wx.showModal({
          title: '登录失败',
          content: message,
          showCancel: false,
        })
      })
  },

  onLogout() {
    wx.showModal({
      title: '退出登录',
      content: '退出后不会删除本地或云端记录，头像昵称将不再显示。',
      confirmText: '退出',
      success: (res) => {
        if (!res.confirm) {
          return
        }
        auth.logout()
        const profile = loadProfile()
        this.setData({
          auth: {
            loggedIn: false,
            nickname: '',
            avatarUrl: '',
          },
          profile,
          avatarText: getAvatarText(profile.nickname),
          editingName: false,
          draftName: profile.nickname,
        })
        wx.showToast({
          title: '已退出登录',
          icon: 'none',
        })
      },
    })
  },

  onAvatarError() {
    if (this.data.auth.avatarUrl) {
      this.setData({
        'auth.avatarUrl': '',
      })
    }
  },

  onCancelName() {
    this.setData({
      editingName: false,
      draftName: this.data.profile.nickname,
    })
  },

  onGoCalendar() {
    wx.switchTab({
      url: '/pages/calendar/calendar',
    })
  },

  onShowDataInfo() {
    wx.showModal({
      title: '数据说明',
      content: '打卡记录先保存在本机；开启云端备份后，文字记录会备份到微信云开发。照片目前只保存在本机，不会上传。',
      showCancel: false,
      confirmText: '知道了',
    })
  },

  onShowAbout() {
    wx.showModal({
      title: '便便打卡',
      content: '版本 1.0.1\n记录身体的每一次信号，也记录认真生活的每一天。',
      showCancel: false,
      confirmText: '好的',
    })
  },
})
