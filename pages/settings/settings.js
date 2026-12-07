const {
  loadCalendarShowAll,
  saveCalendarShowAll,
} = require('../../utils/preferences')

Page({
  data: {
    showAllCalendarTypes: false,
  },

  onShow() {
    this.setData({
      showAllCalendarTypes: loadCalendarShowAll(),
    })
  },

  onCalendarShowAllChange(event) {
    const value = event.detail.value === true
    saveCalendarShowAll(value)
    this.setData({
      showAllCalendarTypes: value,
    })
  },
})
