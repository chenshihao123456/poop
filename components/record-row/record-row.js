const cloudPhoto = require('../../utils/cloud-photo')

Component({
  properties: {
    record: {
      type: Object,
      value: {},
      observer() {
        this.setData({ forceCloudPhoto: false })
      },
    },
  },

  data: {
    forceCloudPhoto: false,
  },

  methods: {
    onEdit() {
      const record = this.data.record
      if (!record || !record.id) {
        return
      }
      this.triggerEvent('edit', {
        id: record.id,
      })
    },

    onPreview() {
      cloudPhoto.previewRecord(this.data.record)
    },

    onPhotoError() {
      const record = this.data.record
      if (record && record.photoFileId && !this.data.forceCloudPhoto) {
        this.setData({ forceCloudPhoto: true })
      }
    },
  },
})
