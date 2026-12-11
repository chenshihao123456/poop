const theme = require('../../utils/theme')
const {
  MAX_LENGTH,
  loadDraft,
  saveDraft,
  clearDraft,
  submitFeedback,
} = require('../../utils/feedback')

Page({
  data: {
    theme: theme.getTheme(),
    content: '',
    maxLength: MAX_LENGTH,
    canSubmit: false,
    submitting: false,
  },

  onLoad() {
    const currentTheme = theme.getTheme()
    theme.applyChrome(currentTheme)
    const draft = loadDraft()
    this.setData({
      theme: currentTheme,
      content: draft,
      canSubmit: Boolean(draft.trim()),
    })
  },

  onShow() {
    const currentTheme = theme.getTheme()
    theme.applyChrome(currentTheme)
    if (currentTheme !== this.data.theme) {
      this.setData({ theme: currentTheme })
    }
  },

  onUnload() {
    if (this.draftTimer) {
      clearTimeout(this.draftTimer)
      this.draftTimer = null
    }
    saveDraft(this.data.content)
  },

  onHide() {
    saveDraft(this.data.content)
  },

  onInput(event) {
    const content = String(event.detail.value || '').slice(0, this.data.maxLength)
    this.setData({
      content,
      canSubmit: Boolean(content.trim()),
    })
    this.scheduleDraft(content)
  },

  scheduleDraft(content) {
    if (this.draftTimer) {
      clearTimeout(this.draftTimer)
    }
    this.draftTimer = setTimeout(() => {
      this.draftTimer = null
      saveDraft(content)
    }, 300)
  },

  onSubmit() {
    if (this.data.submitting) {
      return
    }
    const content = String(this.data.content || '').trim()
    if (!content) {
      wx.showToast({
        title: '请先填写反馈内容',
        icon: 'none',
      })
      return
    }

    this.setData({ submitting: true })
    submitFeedback(content, this.data.theme)
      .then(() => {
        if (this.draftTimer) {
          clearTimeout(this.draftTimer)
          this.draftTimer = null
        }
        clearDraft()
        this.setData({
          content: '',
          canSubmit: false,
          submitting: false,
        })
        wx.showToast({
          title: '感谢你的建议',
          icon: 'success',
          duration: 1200,
        })
        setTimeout(() => {
          wx.navigateBack({
            fail: () => {
              wx.switchTab({ url: '/pages/profile/profile' })
            },
          })
        }, 600)
      })
      .catch((error) => {
        this.setData({ submitting: false })
        wx.showModal({
          title: '提交失败',
          content: (error && (error.message || error.errMsg)) || '请检查网络后重试',
          showCancel: false,
        })
      })
  },
})
