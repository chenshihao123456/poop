const SELECTED_TYPE_KEY = 'checkin.selectedType.v1'
const CALENDAR_SHOW_ALL_KEY = 'checkin.calendarShowAll.v1'

function readStorage(key) {
  try {
    return wx.getStorageSync(key)
  } catch (error) {
    return undefined
  }
}

function writeStorage(key, value) {
  try {
    wx.setStorageSync(key, value)
    return true
  } catch (error) {
    return false
  }
}

function loadSelectedTypeId() {
  const value = readStorage(SELECTED_TYPE_KEY)
  return typeof value === 'string' ? value : ''
}

function saveSelectedTypeId(typeId) {
  if (!typeId) {
    return false
  }
  return writeStorage(SELECTED_TYPE_KEY, String(typeId))
}

function loadCalendarShowAll() {
  return readStorage(CALENDAR_SHOW_ALL_KEY) === true
}

function saveCalendarShowAll(value) {
  return writeStorage(CALENDAR_SHOW_ALL_KEY, value === true)
}

module.exports = {
  SELECTED_TYPE_KEY,
  CALENDAR_SHOW_ALL_KEY,
  loadSelectedTypeId,
  saveSelectedTypeId,
  loadCalendarShowAll,
  saveCalendarShowAll,
}
