const {
  getCustomTypeById,
  saveCustomType,
  deleteCustomType,
  TYPE_NAME_LIMIT,
} = require('../../utils/type-store')
const {
  normalizeStatuses,
} = require('../../utils/checkin-types')
const cloudTypes = require('../../utils/cloud-types')

const COLOR_OPTIONS = [
  '#D08B43',
  '#6F8A63',
  '#C58A9A',
  '#B08A5A',
  '#7C8FA8',
  '#8C6A37',
  '#A05A45',
  '#5C7A75',
]

Page({
  data: {
    isEdit: false,
    typeId: '',
    pageTitle: '新增类型',
    name: '',
    icon: '📌',
    color: COLOR_OPTIONS[0],
    colors: COLOR_OPTIONS,
    statuses: normalizeStatuses(),
    nameLimit: TYPE_NAME_LIMIT,
    saving: false,
  },

  onLoad(options) {
    const typeId = options && options.id ? options.id : ''
    if (!typeId) {
      return
    }

    const type = getCustomTypeById(typeId)
    if (!type) {
      wx.showToast({
        title: '类型不存在',
        icon: 'none',
      })
      setTimeout(() => {
        wx.navigateBack()
      }, 500)
      return
    }

    this.setData({
      isEdit: true,
      typeId,
      pageTitle: '编辑类型',
      name: type.name,
      icon: type.icon,
      color: type.color,
      statuses: normalizeStatuses(type.statuses),
    })
  },

  onNameInput(event) {
    this.setData({ name: event.detail.value })
  },

  onIconInput(event) {
    this.setData({ icon: event.detail.value })
  },

  onColorTap(event) {
    this.setData({ color: event.currentTarget.dataset.color })
  },

  onStatusInput(event) {
    const index = Number(event.currentTarget.dataset.index)
    const statuses = this.data.statuses.map((status, statusIndex) => {
      if (statusIndex !== index) {
        return status
      }
      return Object.assign({}, status, { label: event.detail.value })
    })
    this.setData({ statuses })
  },

  onDelete() {
    if (!this.data.isEdit || this.data.saving) {
      return
    }
    wx.showModal({
      title: '删除类型',
      content: '删除后不能再新增这个类型，但历史记录会保留。确定删除吗？',
      confirmText: '删除',
      confirmColor: '#B05C45',
      success: (res) => {
        if (!res.confirm) {
          return
        }
        deleteCustomType(this.data.typeId)
        cloudTypes.syncTypes(true).catch(() => {})
        wx.showToast({
          title: '已删除',
          icon: 'success',
        })
        setTimeout(() => {
          wx.navigateBack()
        }, 400)
      },
    })
  },

  onSave() {
    if (this.data.saving) {
      return
    }
    const name = (this.data.name || '').trim()
    if (!name) {
      wx.showToast({
        title: '请填写类型名称',
        icon: 'none',
      })
      return
    }

    const statuses = normalizeStatuses(this.data.statuses).map((status) => Object.assign({}, status, {
      label: String(status.label || '').trim(),
    }))
    if (statuses.some((status) => !status.label)) {
      wx.showToast({
        title: '状态名称不能为空',
        icon: 'none',
      })
      return
    }

    this.setData({ saving: true })
    const type = saveCustomType({
      id: this.data.isEdit ? this.data.typeId : '',
      name,
      icon: (this.data.icon || '').trim() || '📌',
      color: this.data.color,
      statuses,
    })

    if (!type) {
      this.setData({ saving: false })
      return
    }

    cloudTypes.syncTypes(true)
      .catch(() => {})
      .then(() => {
        wx.showToast({
          title: this.data.isEdit ? '已保存' : '类型已创建',
          icon: 'success',
        })
        setTimeout(() => {
          wx.navigateBack()
        }, 400)
      })
  },
})
