const { loadTypes } = require('../../utils/records')
const theme = require('../../utils/theme')
const { deleteCustomTypeWithRecords } = require('../../utils/custom-type-cleanup')
const {
  getOrderedTypes,
  saveTypeOrder,
  HOME_TYPE_LIMIT,
} = require('../../utils/home-types')

const ROW_HEIGHT_RPX = 104
const ROW_GAP_RPX = 8

function getWindowWidth() {
  try {
    if (typeof wx.getWindowInfo === 'function') {
      return wx.getWindowInfo().windowWidth || 375
    }
    return wx.getSystemInfoSync().windowWidth || 375
  } catch (error) {
    return 375
  }
}

Page({
  data: {
    theme: theme.getTheme(),
    orderedTypes: [],
    renderItems: [],
    listHeight: 0,
    draggingIndex: -1,
    dragTargetIndex: -1,
    homeLimit: HOME_TYPE_LIMIT,
    saving: false,
  },

  onLoad() {
    const width = getWindowWidth()
    this.rowHeightPx = ROW_HEIGHT_RPX * width / 750
    this.rowStepPx = (ROW_HEIGHT_RPX + ROW_GAP_RPX) * width / 750
    this.loadOrderedTypes()
  },

  onShow() {
    const currentTheme = theme.getTheme()
    theme.applyChrome(currentTheme)
    if (currentTheme !== this.data.theme) {
      this.setData({ theme: currentTheme })
    }
    if (this.rowStepPx) {
      this.loadOrderedTypes()
    }
  },

  loadOrderedTypes() {
    const orderedTypes = getOrderedTypes(loadTypes())
    this.setData({
      orderedTypes,
      renderItems: this.buildItems(orderedTypes, null, -1, 0),
      listHeight: Math.max(
        0,
        (orderedTypes.length - 1) * this.rowStepPx + this.rowHeightPx
      ),
    })
  },

  buildItems(orderedTypes, sourceIndex, targetIndex, delta) {
    const step = this.rowStepPx || 56
    return (orderedTypes || []).map((type, index) => {
      let offset = index * step
      let isDragging = false
      let isTarget = false

      if (sourceIndex !== null && sourceIndex !== undefined) {
        if (index === sourceIndex) {
          isDragging = true
          offset = sourceIndex * step + delta
        } else if (
          targetIndex > sourceIndex
          && index > sourceIndex
          && index <= targetIndex
        ) {
          offset = (index - 1) * step
          isTarget = index === targetIndex
        } else if (
          targetIndex < sourceIndex
          && index >= targetIndex
          && index < sourceIndex
        ) {
          offset = (index + 1) * step
          isTarget = index === targetIndex
        }
      }

      return Object.assign({}, type, {
        offset,
        isDragging,
        isTarget,
      })
    })
  },

  updateDragRender(delta) {
    this.setData({
      renderItems: this.buildItems(
        this.data.orderedTypes,
        this.dragIndex,
        this.dragTargetIndex,
        delta
      ),
    })
  },

  onDragStart(event) {
    const index = Number(event.currentTarget.dataset.index)
    const touch = event.touches && event.touches[0]
    if (!Number.isFinite(index) || !touch) {
      return
    }
    this.dragIndex = index
    this.dragStartY = touch.clientY
    this.dragTargetIndex = index
    this.setData({
      draggingIndex: index,
      dragTargetIndex: index,
      renderItems: this.buildItems(this.data.orderedTypes, index, index, 0),
    })
  },

  onDragMove(event) {
    if (this.dragIndex === undefined || this.dragIndex === null) {
      return
    }
    const touch = event.touches && event.touches[0]
    if (!touch) {
      return
    }
    const step = this.rowStepPx || 56
    const delta = touch.clientY - this.dragStartY
    const target = Math.max(
      0,
      Math.min(
        this.data.orderedTypes.length - 1,
        this.dragIndex + Math.round(delta / step)
      )
    )
    if (target !== this.dragTargetIndex) {
      this.dragTargetIndex = target
      this.setData({ dragTargetIndex: target })
    }
    this.updateDragRender(delta)
  },

  onDragEnd() {
    const source = this.dragIndex
    const target = this.dragTargetIndex
    this.dragIndex = null
    this.dragStartY = 0
    this.dragTargetIndex = -1

    if (source === undefined || source === null) {
      this.setData({ draggingIndex: -1, dragTargetIndex: -1 })
      return
    }

    if (target < 0 || target === source) {
      this.setData({
        draggingIndex: -1,
        dragTargetIndex: -1,
        renderItems: this.buildItems(this.data.orderedTypes, null, -1, 0),
      })
      return
    }

    const orderedTypes = this.data.orderedTypes.slice()
    const moved = orderedTypes.splice(source, 1)[0]
    orderedTypes.splice(target, 0, moved)

    this.setData({
      orderedTypes,
      renderItems: this.buildItems(orderedTypes, null, -1, 0),
      draggingIndex: -1,
      dragTargetIndex: -1,
    })
  },

  onAddType() {
    wx.navigateTo({
      url: '/pages/type/type',
    })
  },

  onEditType(event) {
    const id = event.currentTarget.dataset.id
    if (!id) {
      return
    }
    wx.navigateTo({
      url: `/pages/type/type?id=${encodeURIComponent(id)}`,
    })
  },

  onDeleteType(event) {
    const typeId = event.currentTarget.dataset.id
    const type = this.data.orderedTypes.find((item) => item.id === typeId)
    if (!type || type.builtin) {
      return
    }
    wx.showModal({
      title: '删除类型',
      content: `删除「${type.name}」后，历史记录和照片也会删除，且不可恢复。确定删除吗？`,
      confirmText: '删除',
      confirmColor: '#B05C45',
      success: (res) => {
        if (!res.confirm) {
          return
        }
        if (!deleteCustomTypeWithRecords(typeId)) {
          wx.showToast({
            title: '删除失败',
            icon: 'none',
          })
          return
        }
        this.loadOrderedTypes()
        wx.showToast({
          title: '已删除',
          icon: 'success',
        })
      },
    })
  },

  onSave() {
    if (this.data.saving) {
      return
    }
    const ids = this.data.orderedTypes.map((type) => type.id)
    if (!saveTypeOrder(ids)) {
      wx.showToast({
        title: '保存失败，请重试',
        icon: 'none',
      })
      return
    }
    this.setData({ saving: true })
    wx.showToast({
      title: '已保存',
      icon: 'success',
    })
    setTimeout(() => {
      wx.navigateBack()
    }, 400)
  },
})
