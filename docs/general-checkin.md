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
| 健身 | 轻松 / 适中 / 吃力 |
| 心情 | 开心 / 平静 / 低落 |
| 饮食 | 清淡 / 正常 / 油腻 |
| 便便 | 顺畅 / 一般 / 费力 |

自定义类型只配置：

- 名称
- 图标
- 颜色
- 三个状态名称

没有自定义字段、动态表单或复杂扩展数据。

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
| `poop.profile.v1` | 昵称、本地头像、微信头像缓存、手机号、年龄 |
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

- 首页：固定展示顺序中前三个类型卡片，顺序可在「我的 → 首页三项」配置；一键记录为「一般」
- 记录页：选择类型 + 三个状态 + 备注 + 照片
- 日历：默认只显示当前类型的标记；可在设置中切换为全部类型
- 我的：首页三项配置、新增自定义类型、设置入口
- 设置页：云端备份、日历显示范围
- 类型页：只配置名称、图标、颜色和三个状态
- 首页类型配置页：列出全部类型，拖拽排序；前三个显示在首页；可编辑自定义类型和新增类型

## 七、个人资料

「我的 → 个人资料」支持：

- 本地头像
- 手机号
- 年龄
- 昵称

头像、手机号、年龄只保存在本机 `poop.profile.v1`，不参与云端备份。微信登录后，若未设置本地头像，会把微信头像地址缓存到本地用于展示；微信登录只同步昵称和微信头像到 `users` 集合。

已设置头像时，个人资料里会显示「更换 / 删除」。微信登录返回头像地址时会自动缓存并展示；删除后微信头像缓存也会清除，退出微信后不再显示微信头像。

## 八、设计取舍

- 记录简单优先，不为每个类型设计表单
- 所有类型共用 `smooth/normal/hard` 三个状态值
- 不同场景只改变状态文案和 emoji
- 旧扩展字段不进入新结构
- 需要复杂表单时，另建独立业务，不污染核心打卡记录
