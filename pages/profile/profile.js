const { loadRecords, loadTypes } = require('../../utils/records')
const {
  formatDate,
  parseDate,
} = require('../../utils/date')
const { getMonthSummary } = require('../../utils/calendar')
const {
  loadProfile,
  saveProfile,
  getAvatarText,
  maskPhone,
  NICKNAME_LIMIT,
} = require('../../utils/profile')
const auth = require('../../utils/auth')
const cloudTypes = require('../../utils/cloud-types')
const { getHomeTypes } = require('../../utils/home-types')
const {
  choosePhoto,
  persistPhoto,
  removePhoto,
} = require('../../utils/photo')

function formatStartDate(dateStr) {
  const date = parseDate(dateStr)
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
}

function formatAge(age) {
  return age ? `${age} 岁` : ''
}

function resolveDisplayAvatar(profile, authAvatar) {
  if (!profile) {
    return ''
  }
  if (profile.avatarPath) {
    return profile.avatarPath
  }
  if (profile.wechatAvatarSuppressed) {
    return ''
  }
  return profile.wechatAvatarUrl || authAvatar || ''
}

function isRemoteAvatarPath(path) {
  return /^https?:\/\//.test(path || '')
}

Page({
  data: {
    profile: {
      nickname: '记录者',
      avatarPath: '',
      wechatAvatarUrl: '',
      wechatAvatarSuppressed: false,
      phone: '',
      age: 0,
    },
    avatarText: '记',
    displayAvatar: '',
    phoneText: '',
    ageText: '',
    avatarLoading: false,
    profileSub: '记录运动、心情和每一天',
    homeTypeText: '',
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
      photoBackedCount: 0,
    },
  },

  onShow() {
    this.loadProfileData()
    this.loadAuth()
    this.refreshStats()
    this.refreshTypes()
    cloudTypes.syncTypes()
      .then(() => {
        this.refreshTypes()
      })
      .catch(() => {})
  },

  refreshTypes() {
    const types = loadTypes()
    const homeTypes = getHomeTypes(types)
    this.setData({
      homeTypeText: homeTypes.map((type) => type.name).join(' / '),
    })
  },

  loadProfileData() {
    const profile = loadProfile()
    this.setData({
      profile,
      avatarText: getAvatarText(profile.nickname),
      displayAvatar: profile.avatarPath || '',
      phoneText: profile.phone ? maskPhone(profile.phone) : '',
      ageText: formatAge(profile.age),
    })
  },

  loadAuth() {
    const session = auth.getSession()
    if (!session) {
      let profile = loadProfile()
      if (isRemoteAvatarPath(profile.avatarPath)) {
        profile = saveProfile({ avatarPath: '' })
          || Object.assign({}, profile, { avatarPath: '' })
      }
      this.setData({
        auth: {
          loggedIn: false,
          nickname: '',
          avatarUrl: '',
        },
        profile,
        avatarText: getAvatarText(profile.nickname),
        displayAvatar: profile.avatarPath || '',
        phoneText: profile.phone ? maskPhone(profile.phone) : '',
        ageText: formatAge(profile.age),
      })
      return
    }
    let localProfile = loadProfile()
    if (isRemoteAvatarPath(localProfile.avatarPath)) {
      const migrated = saveProfile({
        avatarPath: '',
        wechatAvatarUrl: localProfile.avatarPath,
      })
      if (migrated) {
        localProfile = migrated
      }
    }
    if (!localProfile.avatarPath
      && !localProfile.wechatAvatarSuppressed
      && session.avatarUrl
      && localProfile.wechatAvatarUrl !== session.avatarUrl) {
      const saved = saveProfile({ wechatAvatarUrl: session.avatarUrl })
      if (saved) {
        localProfile = saved
      }
    }
    const profile = Object.assign({}, localProfile, {
      nickname: session.nickname,
    })
    this.setData({
      auth: {
        loggedIn: true,
        nickname: session.nickname,
        avatarUrl: session.avatarUrl,
      },
      profile,
      avatarText: getAvatarText(session.nickname),
      displayAvatar: resolveDisplayAvatar(localProfile, session.avatarUrl),
      phoneText: localProfile.phone ? maskPhone(localProfile.phone) : '',
      ageText: formatAge(localProfile.age),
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
    const photoBackedCount = records.filter((record) => record.photoFileId).length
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
        photoBackedCount,
      },
      profileSub: startDate
        ? `从 ${formatStartDate(startDate)} 开始记录`
        : '记录运动、心情和每一天',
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
          const profile = saveProfile({ nickname: session.nickname }) || Object.assign(loadProfile(), {
            nickname: session.nickname,
          })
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
        let profile = saveProfile({
          nickname: session.nickname,
          wechatAvatarSuppressed: false,
        }) || Object.assign(loadProfile(), {
          nickname: session.nickname,
          wechatAvatarSuppressed: false,
        })
        if (session.avatarUrl) {
          const withAvatar = saveProfile({ wechatAvatarUrl: session.avatarUrl })
          if (withAvatar) {
            profile = withAvatar
          }
        }
        this.setData({
          profile,
          avatarText: getAvatarText(session.nickname),
          displayAvatar: resolveDisplayAvatar(profile, session.avatarUrl),
          phoneText: profile.phone ? maskPhone(profile.phone) : '',
          ageText: formatAge(profile.age),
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
        const stored = loadProfile()
        const logoutPatch = { wechatAvatarUrl: '' }
        if (isRemoteAvatarPath(stored.avatarPath)) {
          logoutPatch.avatarPath = ''
        }
        const profile = saveProfile(logoutPatch) || Object.assign({}, stored, logoutPatch)
        if (stored.wechatAvatarUrl) {
          removePhoto(stored.wechatAvatarUrl)
        }
        this.setData({
          auth: {
            loggedIn: false,
            nickname: '',
            avatarUrl: '',
          },
          profile,
          avatarText: getAvatarText(profile.nickname),
          displayAvatar: profile.avatarPath || '',
          phoneText: profile.phone ? maskPhone(profile.phone) : '',
          ageText: formatAge(profile.age),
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
    if (this.data.profile.avatarPath) {
      const profile = saveProfile({ avatarPath: '' })
        || Object.assign({}, this.data.profile, { avatarPath: '' })
      this.setData({
        profile,
        displayAvatar: resolveDisplayAvatar(profile, this.data.auth.avatarUrl),
      })
      return
    }
    this.setData({
      displayAvatar: '',
    })
  },

  onChooseAvatar() {
    if (this.data.avatarLoading) {
      return
    }
    this.setData({ avatarLoading: true })
    choosePhoto()
      .then((tempFilePath) => persistPhoto(tempFilePath))
      .then((savedFilePath) => {
        const oldPath = this.data.profile.avatarPath
        const profile = saveProfile({
          avatarPath: savedFilePath,
          wechatAvatarSuppressed: false,
        })
        if (!profile) {
          removePhoto(savedFilePath)
          this.setData({ avatarLoading: false })
          return
        }
        if (oldPath && oldPath !== savedFilePath) {
          removePhoto(oldPath)
        }
        this.setData({
          profile,
          displayAvatar: savedFilePath,
          avatarLoading: false,
        })
        wx.showToast({
          title: '头像已更新',
          icon: 'none',
        })
      })
      .catch((error) => {
        this.setData({ avatarLoading: false })
        const message = error && error.errMsg ? error.errMsg : ''
        if (message.indexOf('cancel') > -1) {
          return
        }
        wx.showToast({
          title: '头像设置失败',
          icon: 'none',
        })
      })
  },

  onDeleteAvatar() {
    const hasWechatAvatar = this.data.auth.loggedIn
      && !this.data.profile.wechatAvatarSuppressed
      && this.data.auth.avatarUrl
    if (!this.data.displayAvatar && !hasWechatAvatar) {
      return
    }
    wx.showModal({
      title: '删除头像',
      content: '删除后将显示昵称首字，确定删除吗？',
      confirmText: '删除',
      confirmColor: '#B05C45',
      success: (res) => {
        if (!res.confirm) {
          return
        }
        const oldPath = this.data.profile.avatarPath
        const oldWechat = this.data.profile.wechatAvatarUrl
        const profile = saveProfile({
          avatarPath: '',
          wechatAvatarUrl: '',
          wechatAvatarSuppressed: true,
        })
        if (!profile) {
          return
        }
        if (oldPath) {
          removePhoto(oldPath)
        }
        if (oldWechat) {
          removePhoto(oldWechat)
        }
        this.setData({
          profile,
          displayAvatar: '',
          avatarText: getAvatarText(profile.nickname),
        })
        wx.showToast({
          title: '头像已删除',
          icon: 'none',
        })
      },
    })
  },

  applyProfilePatch(patch, successTitle) {
    const profile = saveProfile(patch)
    if (!profile) {
      return
    }
    this.setData({
      profile,
      avatarText: getAvatarText(profile.nickname),
      displayAvatar: resolveDisplayAvatar(profile, this.data.auth.avatarUrl),
      phoneText: profile.phone ? maskPhone(profile.phone) : '',
      ageText: formatAge(profile.age),
    })
    wx.showToast({
      title: successTitle,
      icon: 'none',
    })
  },

  onEditPhone() {
    const current = this.data.profile.phone || ''
    wx.showModal({
      title: '设置手机号',
      content: current || '请输入手机号',
      editable: true,
      placeholderText: current ? '输入新手机号，留空清除' : '请输入11位手机号',
      confirmText: '保存',
      success: (res) => {
        if (!res.confirm) {
          return
        }
        const value = String(res.content || '').trim()
        if (!value) {
          this.applyProfilePatch({ phone: '' }, '已清除手机号')
          return
        }
        if (!/^1\d{10}$/.test(value)) {
          wx.showToast({
            title: '请输入11位手机号',
            icon: 'none',
          })
          return
        }
        this.applyProfilePatch({ phone: value }, '手机号已保存')
      },
    })
  },

  onEditAge() {
    const current = this.data.profile.age ? String(this.data.profile.age) : ''
    wx.showModal({
      title: '设置年龄',
      content: current || '请输入年龄',
      editable: true,
      placeholderText: current ? '输入新年龄，留空清除' : '请输入1-120',
      confirmText: '保存',
      success: (res) => {
        if (!res.confirm) {
          return
        }
        const value = String(res.content || '').trim()
        if (!value) {
          this.applyProfilePatch({ age: 0 }, '已清除年龄')
          return
        }
        if (!/^\d{1,3}$/.test(value) || Number(value) < 1 || Number(value) > 120) {
          wx.showToast({
            title: '请输入1-120的年龄',
            icon: 'none',
          })
          return
        }
        this.applyProfilePatch({ age: Number(value) }, '年龄已保存')
      },
    })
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

  onGoSettings() {
    wx.navigateTo({
      url: '/pages/settings/settings',
    })
  },

  onAddType() {
    wx.navigateTo({
      url: '/pages/type/type',
    })
  },

  onConfigureHomeTypes() {
    wx.navigateTo({
      url: '/pages/home-types/home-types',
    })
  },

  onShowDataInfo() {
    wx.showModal({
      title: '数据说明',
      content: '打卡记录先保存在本机；开启云端备份后，记录、自定义类型和照片都会备份到微信云开发。照片备份到云存储，仅当前微信账号可访问。',
      showCancel: false,
      confirmText: '知道了',
    })
  },

  onShowAbout() {
    wx.showModal({
      title: '每日打卡',
      content: '版本 1.0.22\n记录运动、心情、饮食，也记录认真生活的每一天。',
      showCancel: false,
      confirmText: '好的',
    })
  },
})
