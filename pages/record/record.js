const {
  NOTE_LIMIT,
  DEFAULT_TYPE_ID,
  loadTypes,
  getTypeById,
  getStatusOptions,
  addRecord,
  getRecord,
  updateRecord,
  removeRecord,
} = require('../../utils/records')
const {
  formatDate,
  formatTime,
  isValidDate,
  formatDateLabel,
} = require('../../utils/date')
const {
  choosePhoto,
  persistPhoto,
  removePhoto,
} = require('../../utils/photo')

Page({
  data: {
    isEdit: false,
    recordId: '',
    pageTitle: '记录打卡',
    introTitle: '记下这一刻',
    introSub: '选一个状态就好',
    today: '',
    date: '',
    dateLabel: '',
    time: '',
    status: 'normal',
    statusOptions: [],
    note: '',
    photo: '',
    photoIsTemp: false,
    photoLoading: false,
    maxNote: NOTE_LIMIT,
    types: [],
    selectedTypeId: '',
    selectedType: null,
    typeLocked: false,
    saving: false,
  },

  onLoad(options) {
    const today = formatDate(new Date())
    const recordId = options && options.id ? options.id : ''
    const app = getApp()
    let pendingPhoto = ''
    if (app && app.globalData) {
      pendingPhoto = app.globalData.pendingPhoto || ''
      app.globalData.pendingPhoto = ''
    }
    this.originalPhoto = ''

    const types = loadTypes()

    if (recordId) {
      const record = getRecord(recordId)
      if (!record) {
        wx.showToast({
          title: '记录不存在或已删除',
          icon: 'none',
        })
        setTimeout(() => {
          this.leavePage()
        }, 800)
        return
      }
      const type = getTypeById(record.typeId, true) || {
        id: record.typeId,
        name: record.typeName,
        icon: record.typeIcon,
        color: record.typeColor,
        statuses: [],
      }
      const statusOptions = getStatusOptions(record.typeId)
      this.originalPhoto = record.photo || ''
      this.setData({
        isEdit: true,
        recordId,
        pageTitle: '编辑记录',
        introTitle: `调整${type.name}`,
        introSub: '改一改，让它更贴近此刻',
        today,
        date: record.date,
        dateLabel: formatDateLabel(record.date, today),
        time: record.time,
        status: record.status,
        statusOptions,
        note: record.note,
        photo: record.photo || '',
        photoIsTemp: false,
        types,
        selectedTypeId: type.id,
        selectedType: type,
        typeLocked: true,
      })
      return
    }

    const requestedTypeId = options && options.typeId ? decodeURIComponent(options.typeId) : ''
    const type = getTypeById(requestedTypeId)
      || getTypeById(DEFAULT_TYPE_ID)
      || types[0]
    if (!type) {
      wx.showToast({
        title: '请先创建打卡类型',
        icon: 'none',
      })
      return
    }
    let date = options && options.date ? options.date : today
    if (!isValidDate(date) || date > today) {
      date = today
    }
    this.setData({
      today,
      date,
      dateLabel: formatDateLabel(date, today),
      time: formatTime(new Date()),
      status: 'normal',
      statusOptions: getStatusOptions(type.id),
      photo: pendingPhoto,
      photoIsTemp: Boolean(pendingPhoto),
      types,
      selectedTypeId: type.id,
      selectedType: type,
      typeLocked: false,
      pageTitle: `记录${type.name}`,
      introTitle: `记下${type.name}`,
      introSub: '选一个状态就好',
    })
  },

  onShow() {
    const today = formatDate(new Date())
    if (this.data.today && today !== this.data.today) {
      this.setData({
        today,
        dateLabel: this.data.date
          ? formatDateLabel(this.data.date, today)
          : this.data.dateLabel,
      })
    }
  },

  onSelectType(event) {
    if (this.data.isEdit) {
      return
    }
    const typeId = event.currentTarget.dataset.typeId
    const type = getTypeById(typeId)
    if (!type || type.id === this.data.selectedTypeId) {
      return
    }
    this.setData({
      selectedTypeId: type.id,
      selectedType: type,
      status: 'normal',
      statusOptions: getStatusOptions(type.id),
      pageTitle: `记录${type.name}`,
      introTitle: `记下${type.name}`,
    })
  },

  onSelectStatus(event) {
    const status = event.currentTarget.dataset.value
    if (!status) {
      return
    }
    this.setData({ status })
  },

  onDateChange(event) {
    const date = event.detail.value
    this.setData({
      date,
      dateLabel: formatDateLabel(date, this.data.today),
    })
  },

  onTimeChange(event) {
    this.setData({
      time: event.detail.value,
    })
  },

  onNoteInput(event) {
    this.setData({
      note: event.detail.value,
    })
  },

  onChoosePhoto() {
    if (this.data.saving || this.data.photoLoading) {
      return
    }
    this.setData({ photoLoading: true })
    choosePhoto()
      .then((tempFilePath) => {
        this.setData({
          photo: tempFilePath,
          photoIsTemp: true,
          photoLoading: false,
        })
      })
      .catch((error) => {
        this.setData({ photoLoading: false })
        const message = error && error.errMsg ? error.errMsg : ''
        if (message.indexOf('cancel') > -1) {
          return
        }
        wx.showToast({
          title: '未能获取照片',
          icon: 'none',
        })
      })
  },

  onRemovePhoto() {
    if (this.data.saving || this.data.photoLoading) {
      return
    }
    this.setData({
      photo: '',
      photoIsTemp: false,
    })
  },

  onPreviewPhoto() {
    const photo = this.data.photo
    if (!photo) {
      return
    }
    wx.previewImage({
      urls: [photo],
      current: photo,
    })
  },

  onSave() {
    if (this.data.saving) {
      return
    }
    if (this.data.photoLoading) {
      wx.showToast({
        title: '照片处理中，请稍候',
        icon: 'none',
      })
      return
    }
    if (!this.data.date) {
      wx.showToast({
        title: '请选择日期',
        icon: 'none',
      })
      return
    }
    if (this.data.date > formatDate(new Date())) {
      wx.showToast({
        title: '不能记录未来的日期',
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
    if (!this.data.status) {
      wx.showToast({
        title: '请选择状态',
        icon: 'none',
      })
      return
    }

    this.setData({ saving: true })

    if (this.data.photoIsTemp && this.data.photo) {
      const tempPhoto = this.data.photo
      persistPhoto(tempPhoto)
        .then((savedFilePath) => {
          this.setData({
            photo: savedFilePath,
            photoIsTemp: false,
          })
          this.commitSave(savedFilePath, true)
        })
        .catch(() => {
          this.setData({ saving: false })
          wx.showToast({
            title: '照片保存失败',
            icon: 'none',
          })
        })
      return
    }

    this.commitSave(this.data.photo, false)
  },

  commitSave(photoPath, photoWasSaved) {
    const payload = {
      date: this.data.date,
      time: this.data.time,
      typeId: this.data.selectedTypeId,
      status: this.data.status,
      note: (this.data.note || '').trim(),
      photo: photoPath || '',
    }

    const saved = this.data.isEdit
      ? updateRecord(this.data.recordId, payload)
      : addRecord(payload)

    if (!saved) {
      if (photoWasSaved) {
        removePhoto(photoPath)
        this.setData({
          photo: '',
          photoIsTemp: false,
          saving: false,
        })
        return
      }
      this.setData({ saving: false })
      return
    }

    const previousPhoto = this.originalPhoto
    if (previousPhoto && previousPhoto !== payload.photo) {
      removePhoto(previousPhoto)
    }
    this.originalPhoto = payload.photo

    const app = getApp()
    if (app && app.globalData) {
      app.globalData.pendingDate = payload.date
    }

    wx.showToast({
      title: this.data.isEdit ? '已更新' : '打卡成功',
      icon: 'success',
      duration: 1200,
    })

    this.navigateTimer = setTimeout(() => {
      this.leavePage()
    }, 320)
  },

  leavePage() {
    wx.navigateBack({
      delta: 1,
      fail: () => {
        this.setData({ saving: false })
        wx.reLaunch({
          url: '/pages/index/index',
        })
      },
    })
  },

  onDelete() {
    if (this.data.saving || this.data.photoLoading) {
      return
    }
    wx.showModal({
      title: '删除记录',
      content: '删除后记录和照片都无法恢复，确定要删除这条记录吗？',
      confirmText: '删除',
      confirmColor: '#B05C45',
      success: (res) => {
        if (!res.confirm) {
          return
        }
        const removed = removeRecord(this.data.recordId)
        if (!removed) {
          return
        }
        if (this.originalPhoto) {
          removePhoto(this.originalPhoto)
        }
        const app = getApp()
        if (app && app.globalData) {
          app.globalData.pendingDate = this.data.date
        }
        wx.showToast({
          title: '已删除',
          icon: 'success',
          duration: 1000,
        })
        setTimeout(() => {
          this.leavePage()
        }, 300)
      },
    })
  },

  onUnload() {
    if (this.navigateTimer) {
      clearTimeout(this.navigateTimer)
    }
  },
})
