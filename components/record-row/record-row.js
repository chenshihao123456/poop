Component({
  properties: {
    record: {
      type: Object,
      value: {},
    },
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
      const record = this.data.record
      if (!record || !record.photo) {
        return
      }
      wx.previewImage({
        urls: [record.photo],
        current: record.photo,
      })
    },
  },
})
