const store = require('./record-store')
const cloudSync = require('./cloud-sync')

let backupTimer = null
let backupPromise = null

function canUseCloud() {
  if (!wx.cloud
    || typeof wx.cloud.uploadFile !== 'function'
    || typeof wx.cloud.deleteFile !== 'function') {
    return false
  }
  try {
    return cloudSync.getState().enabled === true
  } catch (error) {
    return false
  }
}

function uploadFile(filePath, cloudPath) {
  return new Promise((resolve, reject) => {
    wx.cloud.uploadFile({
      cloudPath,
      filePath,
      success: (res) => {
        if (!res || !res.fileID) {
          reject(new Error('上传文件失败'))
          return
        }
        resolve(res.fileID)
      },
      fail: reject,
    })
  })
}

function deleteCloudPhoto(fileID) {
  if (!fileID || !wx.cloud || typeof wx.cloud.deleteFile !== 'function') {
    return
  }
  wx.cloud.deleteFile({
    fileList: [fileID],
    fail: () => {},
  })
}

function getTempFileURL(fileID) {
  return new Promise((resolve, reject) => {
    wx.cloud.getTempFileURL({
      fileList: [fileID],
      success: (res) => {
        const file = res && res.fileList && res.fileList[0]
        if (!file || !file.tempFileURL) {
          reject(new Error('获取图片地址失败'))
          return
        }
        resolve(file.tempFileURL)
      },
      fail: reject,
    })
  })
}

function previewCloudPhoto(fileID) {
  if (!fileID) {
    return
  }
  getTempFileURL(fileID)
    .then((url) => {
      wx.previewImage({
        urls: [url],
        current: url,
      })
    })
    .catch(() => {
      wx.showToast({
        title: '图片加载失败',
        icon: 'none',
      })
    })
}

function previewRecord(record) {
  if (!record) {
    return
  }
  if (record.photo) {
    wx.previewImage({
      urls: [record.photo],
      current: record.photo,
      fail: () => {
        if (record.photoFileId) {
          previewCloudPhoto(record.photoFileId)
        }
      },
    })
    return
  }
  if (record.photoFileId) {
    previewCloudPhoto(record.photoFileId)
  }
}

function makeCloudPath(record) {
  const random = Math.random().toString(36).slice(2, 8)
  return `record-photos/${record.clientId}/${Date.now()}_${random}.jpg`
}

async function doBackup() {
  if (!canUseCloud()) {
    return { uploaded: 0, failed: 0 }
  }

  const pending = store.getPendingPhotoRecords()
  let uploaded = 0
  let failed = 0

  for (let index = 0; index < pending.length; index += 1) {
    const record = pending[index]
    const current = store.getRecordById(record.id)
    if (!current || current.deletedAt || current.photo !== record.photo) {
      continue
    }

    try {
      const fileID = await uploadFile(current.photo, makeCloudPath(current))
      const latest = store.getRecordById(current.id)
      if (!latest || latest.deletedAt || latest.photo !== current.photo) {
        deleteCloudPhoto(fileID)
        continue
      }
      if (store.markPhotoUploaded(latest.clientId, fileID)) {
        uploaded += 1
        cloudSync.scheduleSync()
      }
    } catch (error) {
      failed += 1
      console.error('photo backup failed', current.clientId, error)
    }
  }

  return { uploaded, failed }
}

function backupPendingPhotos() {
  if (backupPromise) {
    return backupPromise
  }
  backupPromise = doBackup()
    .then((result) => {
      backupPromise = null
      return result
    })
    .catch((error) => {
      backupPromise = null
      throw error
    })
  return backupPromise
}

function scheduleBackup(delay) {
  if (!canUseCloud()) {
    return
  }
  if (backupTimer) {
    clearTimeout(backupTimer)
  }
  const wait = typeof delay === 'number' ? delay : 800
  backupTimer = setTimeout(() => {
    backupTimer = null
    backupPendingPhotos().catch(() => {})
  }, wait)
}

module.exports = {
  scheduleBackup,
  backupPendingPhotos,
  deleteCloudPhoto,
  previewRecord,
}
