const { pad2, formatDate, parseDate } = require('./date')

function buildCalendar(options) {
  const year = options.year
  const month = options.month
  const records = options.records || []
  const selectedDate = options.selectedDate
  const today = options.today

  const countMap = {}
  const colorMap = {}
  records.forEach((record) => {
    countMap[record.date] = (countMap[record.date] || 0) + 1
    if (!colorMap[record.date]) {
      colorMap[record.date] = []
    }
    const color = record.typeColor || '#D08B43'
    if (colorMap[record.date].indexOf(color) < 0) {
      colorMap[record.date].push(color)
    }
  })

  const firstDay = new Date(year, month, 1)
  const start = new Date(year, month, 1 - firstDay.getDay())
  const days = []

  for (let i = 0; i < 42; i += 1) {
    const cellDate = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    const dateStr = formatDate(cellDate)
    const count = countMap[dateStr] || 0
    const dots = (colorMap[dateStr] || []).slice(0, 3)
    days.push({
      key: dateStr,
      date: dateStr,
      day: cellDate.getDate(),
      inMonth: cellDate.getFullYear() === year && cellDate.getMonth() === month,
      isToday: dateStr === today,
      isSelected: dateStr === selectedDate,
      isFuture: dateStr > today,
      count,
      dots,
    })
  }
  return days
}

function getStreak(daySet, today) {
  const cursor = parseDate(today)
  if (!daySet[today]) {
    cursor.setDate(cursor.getDate() - 1)
  }
  let streak = 0
  while (daySet[formatDate(cursor)]) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

function getMonthSummary(records, year, month, today) {
  const monthPrefix = `${year}-${pad2(month + 1)}`
  const daySet = {}
  const monthDaySet = {}
  let monthCount = 0
  let monthDayCount = 0

  records.forEach((record) => {
    daySet[record.date] = true
    if (record.date.slice(0, 7) === monthPrefix) {
      monthCount += 1
      if (!monthDaySet[record.date]) {
        monthDaySet[record.date] = true
        monthDayCount += 1
      }
    }
  })

  return {
    monthCount,
    monthDays: monthDayCount,
    totalCount: records.length,
    totalDays: Object.keys(daySet).length,
    todayCount: records.filter((record) => record.date === today).length,
    streak: getStreak(daySet, today),
  }
}

function canGoToNextMonth(year, month, today) {
  const todayDate = parseDate(today)
  return year * 12 + month < todayDate.getFullYear() * 12 + todayDate.getMonth()
}

module.exports = {
  buildCalendar,
  getMonthSummary,
  canGoToNextMonth,
}
