const store = require('./record-store')
const typeStore = require('./type-store')
const cloudTypes = require('./cloud-types')
const cloudRecords = require('./cloud-records')
const cloudPhoto = require('./cloud-photo')
const { removePhoto } = require('./photo')

function deleteCustomTypeWithRecords(typeId) {
  const type = typeStore.getCustomTypeById(typeId)
  if (!type || type.builtin || type.deletedAt) {
    return false
  }

  const currentRecords = store.loadAllRecords()
  const localRecords = currentRecords.filter((record) => (
    record
    && (record.typeId === typeId || (type.key && record.typeKey === type.key))
  ))
  const removed = store.purgeRecordsByType(typeId, type.key || '')
  if (localRecords.length && removed.length !== localRecords.length) {
    return false
  }

  removed.forEach((record) => {
    if (record.photo) {
      removePhoto(record.photo)
    }
    if (record.photoFileId) {
      cloudPhoto.deleteCloudPhoto(record.photoFileId)
    }
  })

  if (!typeStore.deleteCustomType(typeId)) {
    return false
  }

  cloudRecords.purgeTypeRecords(typeId).catch(() => {})
  cloudTypes.syncTypes(true).catch(() => {})
  return true
}

module.exports = {
  deleteCustomTypeWithRecords,
}
