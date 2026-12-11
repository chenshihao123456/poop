// 身高：7～18 岁采用《WS/T 612—2018 7岁～18岁儿童青少年身高发育等级评价》
// 以 -1SD 和 +1SD 为界，简化为偏矮 / 标准 / 偏高。
// 体重：18 岁及以上采用《WS/T 428—2013 成人体重判定》BMI 标准。
const HEIGHT_STANDARDS = {
  male: {
    7: { low: 119.49, high: 131.47 },
    8: { low: 124.53, high: 136.90 },
    9: { low: 129.27, high: 142.35 },
    10: { low: 133.77, high: 147.75 },
    11: { low: 138.20, high: 153.82 },
    12: { low: 143.33, high: 161.03 },
    13: { low: 151.60, high: 168.78 },
    14: { low: 157.93, high: 173.34 },
    15: { low: 162.14, high: 175.91 },
    16: { low: 164.15, high: 177.01 },
    17: { low: 165.07, high: 177.70 },
    18: { low: 165.12, high: 177.73 },
  },
  female: {
    7: { low: 118.21, high: 130.05 },
    8: { low: 123.09, high: 135.59 },
    9: { low: 128.11, high: 141.71 },
    10: { low: 133.78, high: 148.57 },
    11: { low: 139.72, high: 154.99 },
    12: { low: 145.26, high: 159.56 },
    13: { low: 149.91, high: 162.23 },
    14: { low: 151.98, high: 163.58 },
    15: { low: 152.74, high: 164.19 },
    16: { low: 153.26, high: 164.60 },
    17: { low: 153.50, high: 164.86 },
    18: { low: 154.28, high: 165.74 },
  },
}

const HEIGHT_TYPE_ID = 'sys_height'
const WEIGHT_TYPE_ID = 'sys_weight'

// 《WS/T 423—2022 7岁以下儿童生长标准》表A.1～A.4
// 取 P10 / P90 作为三档简化的边界。
const CHILD_WEIGHT = {
  male: [
    [0, 3.0, 4.0], [1, 3.9, 5.2], [2, 5.0, 6.7], [3, 5.9, 7.8],
    [4, 6.5, 8.6], [5, 7.0, 9.2], [6, 7.4, 9.7], [7, 7.7, 10.1],
    [8, 8.0, 10.4], [9, 8.2, 10.8], [10, 8.4, 11.0], [11, 8.6, 11.3],
    [12, 8.8, 11.5], [15, 9.3, 12.2], [18, 9.9, 12.9], [21, 10.5, 13.7],
    [24, 11.0, 14.4], [30, 12.0, 15.7], [36, 12.8, 16.9], [42, 13.7, 18.1],
    [48, 14.5, 19.4], [54, 15.4, 20.8], [60, 16.4, 22.4], [66, 17.4, 24.0],
    [72, 18.3, 25.7], [81, 19.7, 28.0],
  ],
  female: [
    [0, 2.9, 3.8], [1, 3.7, 4.9], [2, 4.7, 6.2], [3, 5.4, 7.2],
    [4, 6.0, 7.9], [5, 6.4, 8.5], [6, 6.8, 9.0], [7, 7.1, 9.4],
    [8, 7.4, 9.7], [9, 7.6, 10.0], [10, 7.8, 10.3], [11, 8.0, 10.6],
    [12, 8.2, 10.9], [15, 8.8, 11.6], [18, 9.3, 12.3], [21, 9.9, 13.1],
    [24, 10.4, 13.8], [30, 11.4, 15.1], [36, 12.3, 16.4], [42, 13.2, 17.7],
    [48, 14.0, 18.9], [54, 14.8, 20.2], [60, 15.8, 21.6], [66, 16.7, 23.2],
    [72, 17.6, 24.7], [81, 18.8, 26.8],
  ],
}

const CHILD_HEIGHT = {
  male: [
    [0, 48.7, 53.6], [1, 52.5, 57.7], [2, 56.2, 61.7], [3, 59.4, 65.1],
    [4, 61.9, 67.8], [5, 63.9, 69.9], [6, 65.7, 71.8], [7, 67.2, 73.4],
    [8, 68.6, 74.9], [9, 69.8, 76.3], [10, 71.0, 77.6], [11, 72.2, 78.8],
    [12, 73.3, 80.1], [15, 76.5, 83.5], [18, 79.4, 86.8], [21, 82.3, 89.9],
    [24, 84.2, 92.2], [30, 88.9, 97.4], [36, 93.0, 102.0], [42, 96.6, 106.1],
    [48, 99.9, 109.8], [54, 103.2, 113.6], [60, 106.6, 117.4], [66, 109.9, 121.1],
    [72, 113.0, 124.6], [81, 117.4, 129.6],
  ],
  female: [
    [0, 47.9, 52.7], [1, 51.6, 56.6], [2, 55.0, 60.4], [3, 58.0, 63.5],
    [4, 60.4, 66.1], [5, 62.4, 68.2], [6, 64.1, 70.1], [7, 65.6, 71.7],
    [8, 67.0, 73.2], [9, 68.3, 74.6], [10, 69.6, 76.0], [11, 70.8, 77.3],
    [12, 71.9, 78.6], [15, 75.2, 82.1], [18, 78.2, 85.5], [21, 81.1, 88.7],
    [24, 83.0, 90.9], [30, 87.7, 96.1], [36, 91.8, 100.7], [42, 95.4, 104.8],
    [48, 98.8, 108.6], [54, 102.1, 112.3], [60, 105.5, 116.1], [66, 108.7, 119.8],
    [72, 111.7, 123.3], [81, 116.0, 128.2],
  ],
}

function getAgeMonths(birthMonth, dateStr) {
  const match = /^(\d{4})-(\d{2})$/.exec(birthMonth || '')
  if (!match) {
    return -1
  }
  const birthYear = Number(match[1])
  const birthMonthNumber = Number(match[2])
  const dateMatch = /^(\d{4})-(\d{2})-\d{2}$/.exec(dateStr || '')
  const now = new Date()
  const year = dateMatch ? Number(dateMatch[1]) : now.getFullYear()
  const month = dateMatch ? Number(dateMatch[2]) : now.getMonth() + 1
  return (year - birthYear) * 12 + (month - birthMonthNumber)
}

function interpolateChild(table, ageMonths) {
  const list = Array.isArray(table) ? table : []
  if (!list.length) {
    return null
  }
  const month = Math.max(0, Math.min(83, ageMonths))
  if (month <= list[0][0]) {
    return { low: list[0][1], high: list[0][2] }
  }
  for (let index = 1; index < list.length; index += 1) {
    const current = list[index]
    const previous = list[index - 1]
    if (month <= current[0]) {
      const ratio = (month - previous[0]) / (current[0] - previous[0])
      return {
        low: previous[1] + (current[1] - previous[1]) * ratio,
        high: previous[2] + (current[2] - previous[2]) * ratio,
      }
    }
  }
  const last = list[list.length - 1]
  return { low: last[1], high: last[2] }
}

function evaluateChild(typeId, value, profile, ageMonths) {
  const table = typeId === HEIGHT_TYPE_ID
    ? CHILD_HEIGHT[profile.gender]
    : CHILD_WEIGHT[profile.gender]
  const boundary = interpolateChild(table, ageMonths)
  if (!boundary) {
    return { status: '', tip: '暂时无法判断，请手动选择状态' }
  }
  const label = typeId === HEIGHT_TYPE_ID ? '身高' : '体重'
  if (value < boundary.low) {
    return {
      status: 'smooth',
      tip: `已按7岁以下儿童生长标准选择「偏${label === '身高' ? '矮' : '轻'}」`,
    }
  }
  if (value > boundary.high) {
    return {
      status: 'hard',
      tip: `已按7岁以下儿童生长标准选择「偏${label === '身高' ? '高' : '重'}」`,
    }
  }
  return {
    status: 'normal',
    tip: `已按7岁以下儿童生长标准选择「标准」`,
  }
}

function getAgeAtDate(birthMonth, dateStr) {
  const match = /^(\d{4})-(\d{2})$/.exec(birthMonth || '')
  if (!match) {
    return 0
  }
  const birthYear = Number(match[1])
  const birthMonthNumber = Number(match[2])
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr || '')
  const now = new Date()
  const year = dateMatch ? Number(dateMatch[1]) : now.getFullYear()
  const month = dateMatch ? Number(dateMatch[2]) : now.getMonth() + 1
  let age = year - birthYear
  if (month < birthMonthNumber) {
    age -= 1
  }
  return age > 0 ? age : 0
}

function getLatestHeight(records, dateStr) {
  const list = (Array.isArray(records) ? records : [])
    .filter((record) => (
      record
      && record.typeId === HEIGHT_TYPE_ID
      && Number(record.value) > 0
      && (!dateStr || record.date <= dateStr)
    ))
    .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
  return list.length ? Number(list[0].value) : 0
}

function evaluateHeight(value, profile, age) {
  if (age < 7 || age > 18) {
    return {
      status: '',
      tip: '身高自动判断仅适用于 7–18 岁',
    }
  }
  const standards = HEIGHT_STANDARDS[profile.gender]
  const row = standards && standards[age]
  if (!row) {
    return {
      status: '',
      tip: '暂时无法判断，请手动选择状态',
    }
  }
  if (value < row.low) {
    return { status: 'smooth', tip: '已按国家身高发育标准自动选择「偏矮」' }
  }
  if (value > row.high) {
    return { status: 'hard', tip: '已按国家身高发育标准自动选择「偏高」' }
  }
  return { status: 'normal', tip: '已按国家身高发育标准自动选择「标准」' }
}

function evaluateWeight(value, profile, age, records, dateStr) {
  if (age < 18) {
    return {
      status: '',
      tip: '7–17岁体重暂未自动判断，请手动选择状态',
    }
  }
  const height = getLatestHeight(records, dateStr)
  if (!height) {
    return {
      status: '',
      tip: '需要先记录身高，才能判断体重状态',
    }
  }
  const bmi = value / ((height / 100) ** 2)
  if (bmi < 18.5) {
    return { status: 'smooth', tip: 'BMI 偏低，已按中国成人标准选择「偏轻」' }
  }
  if (bmi >= 24) {
    return { status: 'hard', tip: 'BMI 偏高，已按中国成人标准选择「偏重」' }
  }
  return { status: 'normal', tip: 'BMI 正常，已按中国成人标准选择「标准」' }
}

function getAutoStatus(options) {
  const typeId = options && options.typeId
  const value = Number(options && options.value)
  const date = options && options.date
  const profile = options && options.profile
  const records = options && options.records
  if (!Number.isFinite(value) || value <= 0) {
    return { status: '', tip: '' }
  }
  if (!profile || !profile.birthMonth || !profile.gender) {
    return {
      status: '',
      tip: '填写出生年月和性别后，可自动判断状态',
    }
  }
  const ageMonths = getAgeMonths(profile.birthMonth, date)
  if (ageMonths < 0) {
    return {
      status: '',
      tip: '出生年月不完整，暂时无法自动判断',
    }
  }
  if (ageMonths < 84) {
    if (typeId === HEIGHT_TYPE_ID || typeId === WEIGHT_TYPE_ID) {
      return evaluateChild(typeId, value, profile, ageMonths)
    }
    return { status: '', tip: '' }
  }
  const age = Math.floor(ageMonths / 12)
  if (!age) {
    return {
      status: '',
      tip: '出生年月不完整，暂时无法自动判断',
    }
  }
  if (typeId === HEIGHT_TYPE_ID) {
    return evaluateHeight(value, profile, age)
  }
  if (typeId === WEIGHT_TYPE_ID) {
    return evaluateWeight(value, profile, age, records, date)
  }
  return { status: '', tip: '' }
}

module.exports = {
  getAgeAtDate,
  getAgeMonths,
  getAutoStatus,
}
