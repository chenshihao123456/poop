const theme = require('../../utils/theme')
const auth = require('../../utils/auth')
const {
  loadProfile,
  saveProfile,
  getAvatarText,
  NICKNAME_LIMIT,
  SIGNATURE_LIMIT,
  EMAIL_LIMIT,
  GENDERS,
  GENDER_LABELS,
} = require('../../utils/profile')
const {
  choosePhoto,
  persistPhoto,
  removePhoto,
} = require('../../utils/photo')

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

function getGenderIndex(gender) {
  const index = GENDERS.indexOf(gender)
  return index > -1 ? index : 0
}

function formatBirthMonth(value) {
  if (!/^\d{4}-\d{2}$/.test(value || '')) {
    return '请选择'
  }
  return `${value.slice(0, 4)}年${value.slice(5, 7)}月`
}

function getCurrentMonth() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

Page({
  data: {
    theme: theme.getTheme(),
    profile: {},
    avatarText: '记',
    displayAvatar: '',
    nickname: '',
    genderOptions: GENDERS.map((value) => GENDER_LABELS[value]),
    genderIndex: 0,
    genderLabel: '请选择',
    genderValue: '',
    birthMonth: '',
    birthMonthLabel: '请选择',
    birthMonthValue: '',
    birthMonthEnd: getCurrentMonth(),
    birthMonthEndDate: `${getCurrentMonth()}-01`,
    signature: '',
    email: '',
    nicknameLimit: NICKNAME_LIMIT,
    signatureLimit: SIGNATURE_LIMIT,
    emailLimit: EMAIL_LIMIT,
    avatarLoading: false,
    saving: false,
  },

  onLoad() {
    const currentTheme = theme.getTheme()
    theme.applyChrome(currentTheme)
    this.loadProfilePage(currentTheme)
  },

  onShow() {
    const currentTheme = theme.getTheme()
    theme.applyChrome(currentTheme)
    if (currentTheme !== this.data.theme) {
      this.setData({ theme: currentTheme })
    }
  },

  loadProfilePage(currentTheme) {
    const profile = loadProfile()
    const session = auth.getSession()
    const genderIndex = getGenderIndex(profile.gender)
    this.setData({
      theme: currentTheme,
      profile,
      avatarText: getAvatarText(profile.nickname),
      displayAvatar: resolveDisplayAvatar(profile, session && session.avatarUrl),
      nickname: profile.nickname,
      genderIndex,
      genderLabel: profile.gender ? GENDER_LABELS[profile.gender] : '请选择',
      genderValue: profile.gender,
      birthMonth: profile.birthMonth,
      birthMonthLabel: formatBirthMonth(profile.birthMonth),
      birthMonthValue: profile.birthMonth ? `${profile.birthMonth}-01` : '',
      birthMonthEnd: getCurrentMonth(),
      birthMonthEndDate: `${getCurrentMonth()}-01`,
      signature: profile.signature,
      email: profile.email,
    })
  },

  onNicknameInput(event) {
    const nickname = String(event.detail.value || '')
    this.setData({
      nickname,
      avatarText: getAvatarText(nickname),
    })
  },

  onGenderChange(event) {
    const genderIndex = Number(event.detail.value) || 0
    this.setData({
      genderIndex,
      genderLabel: GENDER_LABELS[GENDERS[genderIndex]],
      genderValue: GENDERS[genderIndex],
    })
  },

  onBirthMonthChange(event) {
    const rawValue = String(event.detail.value || '')
    const birthMonth = rawValue.slice(0, 7)
    this.setData({
      birthMonth,
      birthMonthLabel: formatBirthMonth(birthMonth),
      birthMonthValue: rawValue.length === 7 ? `${rawValue}-01` : rawValue,
    })
  },

  onSignatureInput(event) {
    this.setData({
      signature: String(event.detail.value || '').slice(0, this.data.signatureLimit),
    })
  },

  onEmailInput(event) {
    this.setData({
      email: String(event.detail.value || '').slice(0, this.data.emailLimit),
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
          displayAvatar: resolveDisplayAvatar(profile, auth.getSession() && auth.getSession().avatarUrl),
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

  onAvatarError() {
    if (this.data.profile.avatarPath) {
      const profile = saveProfile({ avatarPath: '' })
        || Object.assign({}, this.data.profile, { avatarPath: '' })
      this.setData({
        profile,
        displayAvatar: resolveDisplayAvatar(profile, auth.getSession() && auth.getSession().avatarUrl),
      })
      return
    }
    this.setData({
      displayAvatar: resolveDisplayAvatar(this.data.profile, auth.getSession() && auth.getSession().avatarUrl),
    })
  },

  onSave() {
    if (this.data.saving) {
      return
    }
    const nickname = String(this.data.nickname || '').trim()
    if (!nickname) {
      wx.showToast({
        title: '请填写昵称',
        icon: 'none',
      })
      return
    }

    const email = String(this.data.email || '').trim()
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      wx.showToast({
        title: '邮箱格式不正确',
        icon: 'none',
      })
      return
    }

    this.setData({ saving: true })
    const profile = saveProfile({
      nickname,
      gender: this.data.genderValue,
      birthMonth: this.data.birthMonth,
      signature: this.data.signature,
      email,
    })
    if (!profile) {
      this.setData({ saving: false })
      return
    }

    this.setData({ profile, saving: false })
    wx.showToast({
      title: '已保存',
      icon: 'success',
      duration: 900,
    })
    setTimeout(() => {
      wx.navigateBack()
    }, 400)
  },
})
