# 通用打卡数据模型

核心原则：**记录尽可能简单，只保留最核心数据**。

参考便便打卡的结构：

```text
日期 + 时间 + 类型 + 状态 + 备注 + 照片
```

不再为每个类型保存复杂 JSON 字段。

## 一、类型

类型只负责展示和状态文案：

```js
{
  id: 'sys_exercise',
  clientId: 'sys_exercise',
  key: 'exercise',
  name: '运动',
  icon: '🏃',
  color: '#D08B43',
  builtin: true,
  sortOrder: 10,
  statuses: [
    { value: 'smooth', label: '轻松', emoji: '😌' },
    { value: 'normal', label: '适中', emoji: '🙂' },
    { value: 'hard', label: '费力', emoji: '😣' }
  ]
}
```

系统类型：

| 类型 | 状态 |
| --- | --- |
| 运动 | 轻松 / 适中 / 费力 |
| 心情 | 开心 / 平静 / 低落 |
| 饮食 | 清淡 / 正常 / 油腻 |
| 身高 | 偏矮 / 标准 / 偏高，另填 cm |
| 体重 | 偏轻 / 标准 / 偏重，另填 kg |
| 大姨妈 | 开始 / 进行中 / 结束 |
| 过敏 | 轻微 / 明显 / 严重 |
| 睡眠 | 很好 / 一般 / 不足 |
| 理发 | 剪短 / 修剪 / 染烫 |
| 便便 | 顺畅 / 一般 / 费力 |

自定义类型只配置：

- 名称
- 图标
- 颜色
- 三个状态名称

自定义类型名称不能与系统类型或其他自定义类型重复。自定义类型支持删除，删除类型时会同时删除该类型的历史记录、本地照片和云端照片。

没有自定义字段、动态表单或复杂扩展数据。

历史「健身」类型已移除。开发阶段不会在 App 启动时自动清理旧的 `sys_fitness` 记录；清理工具保留在 `utils/fitness-cleanup.js`，需要时手动执行。

身高和体重在填写数值后会自动判断状态：

- 0–6 岁：依据《WS/T 423—2022 7岁以下儿童生长标准》，按年龄别 P10 / P90 判断身高和体重
- 身高 7–18 岁：依据《WS/T 612—2018》身高发育等级，按 -1SD / +1SD 简化为偏矮 / 标准 / 偏高
- 体重 18 岁及以上：依据《WS/T 428—2013》成人 BMI 标准，取最近一条身高记录计算
- 成年身高没有统一国家健康判定标准，仍由用户手动选择状态
- 7–17 岁体重和缺少身高记录的成年人体重，暂不自动判断

## 二、记录

```js
{
  id: 'r_xxx',
  clientId: 'r_xxx',
  typeId: 'sys_exercise',
  typeKey: 'exercise',
  typeName: '运动',
  typeIcon: '🏃',
  typeColor: '#D08B43',
  date: '2026-12-07',
  time: '19:30',
  status: 'normal',
  value: 0,
  valueUnit: '',
  note: '今天状态不错',
  photo: '',
  photoFileId: '',
  photoStatus: 'none',
  createdAt: 0,
  updatedAt: 0,
  deletedAt: 0,
  syncState: 'pending',
  syncedAt: 0,
  serverId: '',
  version: 0
}
```

核心字段只有：

- 类型
- 日期、时间
- 状态
- 数值（身高 / 体重）
- 备注
- 照片

`typeName/typeIcon/typeColor` 是快照，类型改名或删除后历史记录仍能显示。

## 三、本地存储

| Key | 用途 |
| --- | --- |
| `checkin.records.v2` | 打卡记录主数据 |
| `checkin.types.v2` | 自定义类型 |
| `checkin.selectedType.v1` | 首页上次选择的类型 |
| `checkin.calendarShowAll.v1` | 日历是否显示全部类型 |
| `checkin.homeTypes.v1` | 首页前三个类型的兼容缓存 |
| `checkin.typeOrder.v1` | 全部类型的展示顺序 |
| `poop.profile.v1` | 昵称、本地头像、微信头像缓存、手机号、性别、出生年月、签名、邮箱 |
| `checkin.records.v1` | 上一版记录，仅迁移 |
| `checkin.types.v1` | 上一版类型，仅迁移 |
| `poop.records.v2` / `poop.records.v1` | 旧便便记录，仅迁移 |

迁移备份：

```text
checkin.records.v1.backup
checkin.types.v1.backup
poop.records.v2.backup
poop.records.v1.backup
```

## 四、迁移规则

旧记录只保留：

- `typeId` / `typeKey` / `typeName` / `typeIcon` / `typeColor`
- `date` / `time`
- `status`：优先旧 `status`，其次 `data.status`，否则 `normal`
- `note`
- 照片
- 同步字段

旧 `data` 中的其他字段不再进入新结构；旧数据保留在备份 Key 中。

旧便便记录映射为 `sys_bowel`，状态保留。

## 五、云端

### `records`

| 字段 | 说明 |
| --- | --- |
| `_openid` | 归属用户 |
| `clientId` | 幂等键 |
| `typeId` / `typeKey` | 类型 |
| `typeName` / `typeIcon` / `typeColor` | 展示快照 |
| `date` / `time` | 时间 |
| `status` | `smooth` / `normal` / `hard` |
| `value` | 数值，身高 / 体重使用 |
| `valueUnit` | `cm` / `kg` |
| `note` | 备注 |
| `photoFileId` | 云存储 fileID |
| `photoStatus` | 照片状态 |
| `deletedAt` | 软删除 |
| `version` | 版本 |
| `createdAt` / `updatedAt` | 服务端时间 |

索引：

```text
_openid + clientId        唯一
_openid + updatedAt
_openid + date
_openid + typeId + date
```

### `checkin_types`

| 字段 | 说明 |
| --- | --- |
| `_openid` | 归属用户 |
| `clientId` | 幂等键 |
| `name` / `icon` / `color` | 展示 |
| `statuses` | 三个状态 |
| `deletedAt` | 软删除 |
| `clientCreatedAt` / `clientUpdatedAt` | 客户端时间 |
| `version` | 版本 |

权限：仅创建者可读写。

## 六、页面

- 首页：类型卡片横向滑动，默认展示排序最前的类型，可滑动查看更多；顺序可在「我的 → 首页展示」配置
- 记录页：选择类型 + 三个状态 + 备注 + 照片
- 日历：默认只显示当前类型的标记；可在设置中切换为全部类型
- 我的：头像昵称、记录概览、首页展示、设置、意见与建议、数据说明、版本、退出登录
- 设置页：云端同步、日历显示范围、浅色/深色主题
- 类型页：只配置名称、图标、颜色和三个状态
- 首页类型配置页：列出全部类型，拖拽排序；前三个显示在首页；可编辑自定义类型和新增类型

## 七、我的页

「我的」页保留：

- 头像、昵称
- 累计天数、累计记录、连续天数
- 首页展示
- 设置
- 意见与建议
- 数据说明
- 版本
- 退出微信登录

手机号、性别、出生年月、签名和邮箱只保存在本机，不参与云端同步。

「我的 → 设置 → 个人资料」支持设置头像、昵称、性别、出生年月、签名和邮箱。

## 八、主题

「我的 → 设置 → 外观」支持浅色系和深色系切换：

- 选择保存在 `checkin.theme.v1`
- 切换后同步更新页面背景、导航栏和 TabBar
- 页面在 `onShow` 时读取最新主题
- 所有页面通过 `theme-light` / `theme-dark` 根节点类应用配色

## 九、设计取舍

- 记录简单优先，不为每个类型设计表单
- 所有类型共用 `smooth/normal/hard` 三个状态值
- 不同场景只改变状态文案和 emoji
- 旧扩展字段不进入新结构
- 需要复杂表单时，另建独立业务，不污染核心打卡记录
