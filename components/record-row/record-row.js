const cloudPhoto = require('../../utils/cloud-photo')

Component({
  properties: {
    theme: {
      type: String,
      value: 'light',
    },
    galleryMode: {
      type: Boolean,
      value: false,
    },
    record: {
      type: Object,
      value: {},
      observer() {
        this.setData({
          forceCloudPhoto: false,
          swipeOffset: 0,
          swiping: false,
        })
      },
    },
    previewRecords: {
      type: Array,
      value: [],
    },
  },

  data: {
    forceCloudPhoto: false,
    swipeOffset: 0,
    swiping: false,
  },

  lifetimes: {
    attached() {
      const info = typeof wx.getWindowInfo === 'function'
        ? wx.getWindowInfo()
        : wx.getSystemInfoSync()
      this.deleteWidth = 140 * (info.windowWidth || 375) / 750
    },
  },

  methods: {
    onEdit() {
      if (this.data.swipeOffset !== 0) {
        this.setData({ swipeOffset: 0 })
        return
      }
      if (this.swipeMoved) {
        return
      }
      const record = this.data.record
      if (!record || !record.id) {
        return
      }
      this.triggerEvent('edit', {
        id: record.id,
      })
    },

    onTouchStart(event) {
      const touch = event.touches && event.touches[0]
      if (!touch) {
        return
      }
      this.touchStartX = touch.clientX
      this.touchStartY = touch.clientY
      this.touchStartOffset = this.data.swipeOffset
      this.swipeMoved = false
      this.swipeHorizontal = false
    },

    onTouchMove(event) {
      const touch = event.touches && event.touches[0]
      if (!touch || this.touchStartX === undefined) {
        return
      }
      const dx = touch.clientX - this.touchStartX
      const dy = touch.clientY - this.touchStartY
      if (!this.swipeHorizontal) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) {
          return
        }
        this.swipeHorizontal = Math.abs(dx) > Math.abs(dy)
      }
      if (!this.swipeHorizontal) {
        return
      }
      this.swipeMoved = true
      const offset = Math.max(
        -this.deleteWidth,
        Math.min(0, this.touchStartOffset + dx),
      )
      this.setData({
        swipeOffset: offset,
        swiping: true,
      })
    },

    onTouchEnd() {
      if (!this.swipeHorizontal) {
        this.swipeMoved = false
        return
      }
      const open = this.data.swipeOffset < -this.deleteWidth / 2
      this.setData({
        swipeOffset: open ? -this.deleteWidth : 0,
        swiping: false,
      })
      this.touchStartX = undefined
      this.touchStartY = undefined
      this.touchStartOffset = 0
      setTimeout(() => {
        this.swipeMoved = false
      }, 80)
    },

    onPreview() {
      const record = this.data.record
      if (!record) {
        return
      }
      if (this.data.galleryMode) {
        this.triggerEvent('preview', {
          id: record.id,
          typeId: record.typeId,
        })
        return
      }
      const source = Array.isArray(this.data.previewRecords) && this.data.previewRecords.length
        ? this.data.previewRecords
        : [record]
      const sameType = source.filter((item) => (
        item
        && item.typeId === record.typeId
        && (item.photo || item.photoFileId)
      ))
      if (!sameType.some((item) => item.id === record.id || item.clientId === record.clientId)) {
        sameType.push(record)
      }
      if (sameType.length > 1) {
        cloudPhoto.previewRecordList(sameType, record)
        return
      }
      cloudPhoto.previewRecord(record)
    },

    onDelete() {
      const record = this.data.record
      if (!record || !record.id) {
        return
      }
      this.triggerEvent('delete', {
        id: record.id,
      })
    },

    onPhotoError() {
      const record = this.data.record
      if (record && record.photoFileId && !this.data.forceCloudPhoto) {
        this.setData({ forceCloudPhoto: true })
      }
    },
  },
})
