const STATUS_VALUES = ['smooth', 'normal', 'hard']
const DEFAULT_STATUS = 'normal'
const DEFAULT_TYPE_ID = 'sys_exercise'
const BOWEL_TYPE_ID = 'sys_bowel'

const DEFAULT_STATUS_LABELS = ['很好', '一般', '不好']
const DEFAULT_STATUS_EMOJIS = ['😊', '😐', '😔']

const STATUS_META = {
  smooth: {
    label: '很好',
    emoji: '😊',
  },
  normal: {
    label: '一般',
    emoji: '😐',
  },
  hard: {
    label: '不好',
    emoji: '😔',
  },
}

function makeStatuses(labels, emojis) {
  return STATUS_VALUES.map((value, index) => ({
    value,
    label: labels[index],
    emoji: emojis[index],
  }))
}

const SYSTEM_TYPES = [
  {
    id: 'sys_exercise',
    clientId: 'sys_exercise',
    key: 'exercise',
    name: '运动',
    icon: '🏃',
    color: '#D08B43',
    builtin: true,
    quickEnabled: true,
    sortOrder: 10,
    statuses: makeStatuses(
      ['轻松', '适中', '费力'],
      ['😌', '🙂', '😣'],
    ),
  },
  {
    id: 'sys_mood',
    clientId: 'sys_mood',
    key: 'mood',
    name: '心情',
    icon: '🌤️',
    color: '#C58A9A',
    builtin: true,
    quickEnabled: true,
    sortOrder: 30,
    statuses: makeStatuses(
      ['开心', '平静', '低落'],
      ['😊', '😐', '😔'],
    ),
  },
  {
    id: 'sys_diet',
    clientId: 'sys_diet',
    key: 'diet',
    name: '饮食',
    icon: '🥗',
    color: '#B08A5A',
    builtin: true,
    quickEnabled: true,
    sortOrder: 40,
    statuses: makeStatuses(
      ['清淡', '正常', '油腻'],
      ['🥗', '🍚', '🍔'],
    ),
  },
  {
    id: 'sys_height',
    clientId: 'sys_height',
    key: 'height',
    name: '身高',
    icon: '📏',
    color: '#6F8A63',
    builtin: true,
    quickEnabled: true,
    sortOrder: 50,
    metric: {
      label: '身高',
      unit: 'cm',
      placeholder: '例如 175',
      min: 30,
      max: 250,
    },
    statuses: makeStatuses(
      ['偏矮', '标准', '偏高'],
      ['📏', '📐', '📏'],
    ),
  },
  {
    id: 'sys_weight',
    clientId: 'sys_weight',
    key: 'weight',
    name: '体重',
    icon: '⚖️',
    color: '#B08A5A',
    builtin: true,
    quickEnabled: true,
    sortOrder: 60,
    metric: {
      label: '体重',
      unit: 'kg',
      placeholder: '例如 65.5',
      min: 1,
      max: 300,
    },
    statuses: makeStatuses(
      ['偏轻', '标准', '偏重'],
      ['🪶', '⚖️', '🧱'],
    ),
  },
  {
    id: 'sys_period',
    clientId: 'sys_period',
    key: 'period',
    name: '大姨妈',
    icon: '🩸',
    color: '#C58A9A',
    builtin: true,
    quickEnabled: true,
    sortOrder: 70,
    statuses: makeStatuses(
      ['开始', '进行中', '结束'],
      ['🩸', '🌙', '✅'],
    ),
  },
  {
    id: 'sys_allergy',
    clientId: 'sys_allergy',
    key: 'allergy',
    name: '过敏',
    icon: '🤧',
    color: '#B05C45',
    builtin: true,
    quickEnabled: true,
    sortOrder: 75,
    statuses: makeStatuses(
      ['轻微', '明显', '严重'],
      ['😷', '🤧', '🚨'],
    ),
  },
  {
    id: 'sys_sleep',
    clientId: 'sys_sleep',
    key: 'sleep',
    name: '睡眠',
    icon: '😴',
    color: '#7C8FA8',
    builtin: true,
    quickEnabled: true,
    sortOrder: 80,
    statuses: makeStatuses(
      ['很好', '一般', '不足'],
      ['😴', '😐', '🥱'],
    ),
  },
  {
    id: 'sys_haircut',
    clientId: 'sys_haircut',
    key: 'haircut',
    name: '理发',
    icon: '💈',
    color: '#7C8FA8',
    builtin: true,
    quickEnabled: true,
    sortOrder: 85,
    statuses: makeStatuses(
      ['剪短', '修剪', '染烫'],
      ['✂️', '💈', '🎨'],
    ),
  },
  {
    id: 'sys_bowel',
    clientId: 'sys_bowel',
    key: 'bowel',
    name: '便便',
    icon: '💩',
    color: '#8C6A37',
    builtin: true,
    quickEnabled: true,
    sortOrder: 90,
    statuses: makeStatuses(
      ['顺畅', '一般', '费力'],
      ['😌', '🙂', '😣'],
    ),
  },
]

function normalizeStatuses(rawStatuses) {
  const list = Array.isArray(rawStatuses) ? rawStatuses : []
  return STATUS_VALUES.map((value, index) => {
    const existing = list.find((item) => item && item.value === value)
      || list[index]
      || {}
    const fallback = STATUS_META[value]
    return {
      value,
      label: typeof existing.label === 'string' && existing.label.trim()
        ? existing.label.trim().slice(0, 8)
        : (fallback.label || DEFAULT_STATUS_LABELS[index]),
      emoji: typeof existing.emoji === 'string' && existing.emoji
        ? existing.emoji.slice(0, 4)
        : (fallback.emoji || DEFAULT_STATUS_EMOJIS[index]),
    }
  })
}

function getSystemTypes() {
  return SYSTEM_TYPES
}

function getAllTypes(customTypes, includeDeleted) {
  const list = SYSTEM_TYPES.slice()
  ;(customTypes || []).forEach((type) => {
    if (type && (includeDeleted || !type.deletedAt)) {
      list.push(type)
    }
  })
  return list.sort((a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0))
}

function getTypeById(typeId, customTypes, includeDeleted) {
  const types = getAllTypes(customTypes, includeDeleted)
  return types.find((type) => type.id === typeId) || null
}

function getTypeSnapshot(type) {
  return {
    typeId: type.id,
    typeKey: type.key || type.id,
    typeName: type.name,
    typeIcon: type.icon || '📌',
    typeColor: type.color || '#D08B43',
    valueUnit: type.metric ? type.metric.unit : '',
  }
}

function getStatusMeta(type, status) {
  const statuses = normalizeStatuses(type && type.statuses)
  const value = STATUS_VALUES.indexOf(status) > -1 ? status : DEFAULT_STATUS
  const meta = statuses.find((item) => item.value === value) || statuses[1]
  return {
    value,
    label: meta.label,
    emoji: meta.emoji,
  }
}

function getStatusOptions(type) {
  return normalizeStatuses(type && type.statuses).map((item) => ({
    value: item.value,
    label: item.label,
    emoji: item.emoji,
  }))
}

function getDefaultStatus(type) {
  const options = getStatusOptions(type)
  const normal = options.find((item) => item.value === DEFAULT_STATUS)
  return normal ? normal.value : DEFAULT_STATUS
}

function formatStatus(type, status) {
  return getStatusMeta(type, status).label
}

module.exports = {
  STATUS_VALUES,
  DEFAULT_STATUS,
  DEFAULT_TYPE_ID,
  BOWEL_TYPE_ID,
  DEFAULT_STATUS_LABELS,
  SYSTEM_TYPES,
  normalizeStatuses,
  getSystemTypes,
  getAllTypes,
  getTypeById,
  getTypeSnapshot,
  getStatusMeta,
  getStatusOptions,
  getDefaultStatus,
  formatStatus,
}
