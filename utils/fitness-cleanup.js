const store = require('./record-store')
const { removePhoto } = require('./photo')
const cloudPhoto = require('./cloud-photo')
const { SELECTED_TYPE_KEY } = require('./preferences')

const FITNESS_TYPE_ID = 'sys_fitness'

function clearSelectedFitness() {
  try {
    if (wx.getStorageSync(SELECTED_TYPE_KEY) === FITNESS_TYPE_ID) {
      wx.removeStorageSync(SELECTED_TYPE_KEY)
    }
  } catch (error) {
    // 忽略本地偏好清理失败。
  }
}

function purgeFitnessData() {
  clearSelectedFitness()
  const removed = store.purgeRecordsByType(FITNESS_TYPE_ID, 'fitness')
  removed.forEach((record) => {
    if (record.photo) {
      removePhoto(record.photo)
    }
    if (record.photoFileId) {
      cloudPhoto.deleteCloudPhoto(record.photoFileId)
    }
  })
  return removed.length
}

module.exports = {
  FITNESS_TYPE_ID,
  purgeFitnessData,
}
