const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

function pad2(value) {
  return value < 10 ? `0${value}` : `${value}`
}

function formatDate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function parseDate(dateStr) {
  const parts = String(dateStr).split('-').map(Number)
  return new Date(parts[0], parts[1] - 1, parts[2])
}

function formatTime(date) {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

function isValidDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false
  }
  return formatDate(parseDate(dateStr)) === dateStr
}

function getDaysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate()
}

function formatTodayPill(dateStr) {
  const date = parseDate(dateStr)
  return `${date.getMonth() + 1}月${date.getDate()}日 · 周${WEEKDAYS[date.getDay()]}`
}

function formatDateLabel(dateStr, todayStr) {
  const date = parseDate(dateStr)
  const today = parseDate(todayStr)
  const weekday = `周${WEEKDAYS[date.getDay()]}`
  const prefix = dateStr === todayStr ? '今天 · ' : ''
  const yearPrefix = date.getFullYear() === today.getFullYear()
    ? ''
    : `${date.getFullYear()}年`
  return `${prefix}${yearPrefix}${date.getMonth() + 1}月${date.getDate()}日 ${weekday}`
}

function formatDateTime(timestamp) {
  if (!timestamp) {
    return ''
  }
  const date = new Date(Number(timestamp))
  if (isNaN(date.getTime())) {
    return ''
  }
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

function formatShortDateLabel(dateStr, todayStr) {
  if (dateStr === todayStr) {
    return '今天'
  }
  const date = parseDate(dateStr)
  const today = parseDate(todayStr)
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  if (dateStr === formatDate(yesterday)) {
    return '昨天'
  }
  if (date.getFullYear() === today.getFullYear()) {
    return `${date.getMonth() + 1}月${date.getDate()}日`
  }
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
}

module.exports = {
  WEEKDAYS,
  pad2,
  formatDate,
  parseDate,
  formatTime,
  isValidDate,
  getDaysInMonth,
  formatTodayPill,
  formatDateLabel,
  formatDateTime,
  formatShortDateLabel,
}
