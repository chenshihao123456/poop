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
  loadRecords,
} = require('../../utils/records')
const { loadProfile } = require('../../utils/profile')
const { getAutoStatus } = require('../../utils/health-status')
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
const cloudPhoto = require('../../utils/cloud-photo')
const theme = require('../../utils/theme')

Page({
  data: {
    theme: theme.getTheme(),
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
    metric: null,
    valueInput: '',
    autoStatusTip: '',
    statusAuto: false,
    note: '',
    photo: '',
    photoFileId: '',
    photoSrc: '',
    photoTip: '',
    photoRemoved: false,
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
      const photo = record.photo || ''
      const photoFileId = record.photoFileId || ''
      this.originalPhoto = photo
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
        metric: type.metric || null,
        valueInput: record.value ? String(record.value) : '',
        autoStatusTip: type.metric ? '修改数值后会重新判断状态' : '',
        statusAuto: false,
        note: record.note,
        photo,
        photoFileId,
        photoSrc: photo || photoFileId,
        photoTip: photoFileId && !photo ? '云端照片' : (photo ? '照片已添加' : ''),
        photoRemoved: false,
        photoIsTemp: false,
        types,
        selectedTypeId: type.id,
        selectedType: type,
        typeLocked: true,
      }, () => {
        if (type.metric && record.value) {
          this.applyAutoMetricStatus(record.value, record.date)
        }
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
      metric: type.metric || null,
      valueInput: '',
      autoStatusTip: type.metric ? '填写数值后自动判断状态' : '',
      statusAuto: false,
      photo: pendingPhoto,
      photoSrc: pendingPhoto,
      photoTip: pendingPhoto ? '照片已添加' : '',
      photoFileId: '',
      photoRemoved: false,
      photoIsTemp: Boolean(pendingPhoto),
      types,
      selectedTypeId: type.id,
      selectedType: type,
      typeLocked: false,
      pageTitle: `记录${type.name}`,
      introTitle: `记下${type.name}`,
      introSub: type.metric ? '填写数值并选一个状态' : '选一个状态就好',
    })
  },

  onShow() {
    const currentTheme = theme.getTheme()
    theme.applyChrome(currentTheme)
    if (currentTheme !== this.data.theme) {
      this.setData({ theme: currentTheme })
    }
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
      metric: type.metric || null,
      valueInput: '',
      autoStatusTip: type.metric ? '填写数值后自动判断状态' : '',
      statusAuto: false,
      pageTitle: `记录${type.name}`,
      introTitle: `记下${type.name}`,
      introSub: type.metric ? '填写数值并选一个状态' : '选一个状态就好',
    })
  },

  onSelectStatus(event) {
    const status = event.currentTarget.dataset.value
    if (!status) {
      return
    }
    this.setData({
      status,
      statusAuto: false,
      autoStatusTip: this.data.metric ? '已手动选择状态' : '',
    })
  },

  onDateChange(event) {
    const date = event.detail.value
    this.setData({
      date,
      dateLabel: formatDateLabel(date, this.data.today),
    })
    this.applyAutoMetricStatus(this.data.valueInput, date)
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

  onValueInput(event) {
    let value = String(event.detail.value || '').replace(/[^\d.]/g, '')
    const dotIndex = value.indexOf('.')
    if (dotIndex > -1) {
      const integerPart = value.slice(0, dotIndex)
      const decimalPart = value.slice(dotIndex + 1).replace(/\./g, '').slice(0, 1)
      value = `${integerPart}.${decimalPart}`
    }
    this.setData({ valueInput: value })
    this.applyAutoMetricStatus(value)
  },

  applyAutoMetricStatus(value, date) {
    if (!this.data.metric) {
      return
    }
    const numericValue = Number(value)
    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      this.setData({
        autoStatusTip: '填写数值后自动判断状态',
        statusAuto: false,
      })
      return
    }
    const result = getAutoStatus({
      typeId: this.data.selectedTypeId,
      value: numericValue,
      date: date || this.data.date,
      profile: loadProfile(),
      records: loadRecords(),
    })
    if (result.status) {
      this.setData({
        status: result.status,
        statusAuto: true,
        autoStatusTip: result.tip,
      })
      return
    }
    this.setData({
      statusAuto: false,
      autoStatusTip: result.tip || '请手动选择状态',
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
          photoSrc: tempFilePath,
          photoFileId: '',
          photoTip: '照片已添加',
          photoRemoved: false,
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
      photoSrc: '',
      photoFileId: '',
      photoTip: '',
      photoRemoved: true,
      photoIsTemp: false,
    })
  },

  onPreviewPhoto() {
    const photo = this.data.photo
    if (photo) {
      wx.previewImage({
        urls: [photo],
        current: photo,
      })
      return
    }
    if (this.data.photoFileId) {
      cloudPhoto.previewRecord({
        photo: '',
        photoFileId: this.data.photoFileId,
      })
    }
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
    if (this.data.metric) {
      const rawValue = String(this.data.valueInput || '').trim()
      const numericValue = Number(rawValue)
      if (!rawValue) {
        wx.showToast({
          title: `请填写${this.data.metric.label}数值`,
          icon: 'none',
        })
        return
      }
      if (!Number.isFinite(numericValue)
        || numericValue < this.data.metric.min
        || numericValue > this.data.metric.max) {
        wx.showToast({
          title: `请输入有效的${this.data.metric.label}`,
          icon: 'none',
        })
        return
      }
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
    const metricValue = this.data.metric
      ? Math.round(Number(this.data.valueInput) * 10) / 10
      : 0
    const payload = {
      date: this.data.date,
      time: this.data.time,
      typeId: this.data.selectedTypeId,
      status: this.data.status,
      value: metricValue,
      valueUnit: this.data.metric ? this.data.metric.unit : '',
      note: (this.data.note || '').trim(),
      photo: photoPath || '',
      photoRemoved: this.data.photoRemoved === true,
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
