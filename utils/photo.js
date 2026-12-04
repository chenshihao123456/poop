function choosePhoto() {
  return new Promise((resolve, reject) => {
    const handlePath = (filePath) => {
      if (!filePath) {
        reject(new Error('empty image path'))
        return
      }
      resolve(filePath)
    }

    if (typeof wx.chooseMedia === 'function') {
      wx.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['camera', 'album'],
        sizeType: ['compressed'],
        camera: 'back',
        success: (res) => {
          const file = res.tempFiles && res.tempFiles[0]
          handlePath(file && file.tempFilePath)
        },
        fail: reject,
      })
      return
    }

    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['camera', 'album'],
      success: (res) => {
        handlePath((res.tempFilePaths || [])[0])
      },
      fail: reject,
    })
  })
}

function persistPhoto(tempFilePath) {
  return new Promise((resolve, reject) => {
    if (!tempFilePath) {
      reject(new Error('empty temp path'))
      return
    }

    const onSuccess = (res) => {
      if (!res || !res.savedFilePath) {
        reject(new Error('save file failed'))
        return
      }
      resolve(res.savedFilePath)
    }

    if (typeof wx.saveFile === 'function') {
      wx.saveFile({
        tempFilePath,
        success: onSuccess,
        fail: reject,
      })
      return
    }

    const fileSystem = wx.getFileSystemManager && wx.getFileSystemManager()
    if (!fileSystem || !fileSystem.saveFile) {
      reject(new Error('save api unavailable'))
      return
    }
    fileSystem.saveFile({
      tempFilePath,
      success: onSuccess,
      fail: reject,
    })
  })
}

function removePhoto(filePath) {
  if (!filePath) {
    return
  }

  const fallback = () => {
    try {
      const fileSystem = wx.getFileSystemManager && wx.getFileSystemManager()
      if (fileSystem && fileSystem.unlink) {
        fileSystem.unlink({
          filePath,
          fail: () => {},
        })
      }
    } catch (error) {
      // 文件可能已被系统清理，忽略清理失败。
    }
  }

  if (typeof wx.removeSavedFile === 'function') {
    wx.removeSavedFile({
      filePath,
      fail: fallback,
    })
    return
  }
  fallback()
}

module.exports = {
  choosePhoto,
  persistPhoto,
  removePhoto,
}
