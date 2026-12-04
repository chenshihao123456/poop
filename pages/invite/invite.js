const care = require('../../utils/care')
const { loadProfile } = require('../../utils/profile')

Page({
  data: {
    ownerName: '',
    token: '',
    expiresAt: 0,
    shareReady: false,
    creating: false,
    links: [],
    linksLoaded: false,
    error: '',
  },

  onLoad() {
    const profile = loadProfile()
    this.setData({
      ownerName: profile.nickname,
    })
  },

  onShow() {
    this.loadLinks()
  },

  loadLinks() {
    care.listLinks()
      .then((result) => {
        this.setData({
          links: result.links || [],
          linksLoaded: true,
          error: '',
        })
      })
      .catch((error) => {
        this.setData({
          linksLoaded: true,
          error: error && error.message ? error.message : '共享列表加载失败',
        })
      })
  },

  onCreateInvite() {
    if (this.data.creating) {
      return
    }
    this.setData({ creating: true })

    care.createInvite(this.data.ownerName)
      .then((result) => {
        this.setData({
          creating: false,
          token: result.token,
          ownerName: result.ownerName || this.data.ownerName,
          expiresAt: result.expiresAt || 0,
          shareReady: true,
          error: '',
        })
        wx.showToast({
          title: '邀请已生成',
          icon: 'success',
        })
      })
      .catch((error) => {
        this.setData({ creating: false })
        wx.showModal({
          title: '生成失败',
          content: (error && error.message) || '请确认 care 云函数已部署并安装依赖',
          showCancel: false,
        })
      })
  },

  onShareAppMessage() {
    if (!this.data.token) {
      return {
        title: '便便打卡',
        path: '/pages/index/index',
      }
    }
    return {
      title: '邀请你帮我记录打卡',
      path: `/pages/helper/helper?token=${encodeURIComponent(this.data.token)}`,
    }
  },

  onRevoke(event) {
    const linkId = event.currentTarget.dataset.id
    if (!linkId) {
      return
    }
    wx.showModal({
      title: '移除家人',
      content: '移除后，对方将不能再帮你添加记录。',
      confirmText: '移除',
      success: (res) => {
        if (!res.confirm) {
          return
        }
        care.revokeLink(linkId)
          .then(() => {
            this.loadLinks()
            wx.showToast({
              title: '已移除',
              icon: 'none',
            })
          })
          .catch((error) => {
            wx.showModal({
              title: '操作失败',
              content: (error && error.message) || '请稍后重试',
              showCancel: false,
            })
          })
      },
    })
  },
})
