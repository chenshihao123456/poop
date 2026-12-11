# 云开发双向同步接入说明

> 当前项目 [config/cloud.js](../config/cloud.js) 已配置环境 ID。如果切换到其他云环境，替换其中的 `envId` 即可。

当前版本实现的是 **本地优先 + 云端双向同步**：

- 本地 `checkin.records.v2` 仍是主数据
- 类型保存在 `checkin.types.v2`
- 开启后，打卡记录和类型会在本机与云端之间双向同步
- 照片文件上传到云存储，记录中保存 `photoFileId`
- 云端失败不会影响本地打卡
- 登录成功、App 回到前台、网络恢复时会尝试拉取云端记录并推送本地待同步记录

## 1. 创建云环境

照片备份的云存储权限见 [cloud-photo-backup.md](cloud-photo-backup.md)。

1. 用微信开发者工具打开项目
2. 顶部点击「云开发」，创建一个环境（例如 `poop-prod`）
3. 复制环境 ID，填入 [config/cloud.js](../config/cloud.js)

```js
module.exports = {
  envId: '你的环境ID',
  functionName: 'syncRecords',
  batchSize: 5,
}
```

环境 ID 为空时，小程序保持纯本地模式。

## 2. 创建数据库集合

在云开发控制台创建集合：

```text
records
checkin_types
feedback
```

`records` 保存打卡记录，`checkin_types` 保存用户自定义类型，`feedback` 保存文字意见与建议。

建议权限设置为「仅创建者可读写」。实际写入都通过云函数完成，云函数使用管理员权限。`feedback` 由客户端直接写入，必须使用「仅创建者可读写」。

创建索引：

| 索引 | 字段 | 类型 |
| --- | --- | --- |
| 唯一索引 | `_openid` + `clientId` | 升序 |
| 普通索引 | `_openid` + `updatedAt` | 升序 |
| 普通索引 | `_openid` + `date` | 升序 |
| 普通索引 | `_openid` + `typeId` + `date` | 升序 |

`checkin_types` 索引：

| 索引 | 字段 | 类型 |
| --- | --- | --- |
| 唯一索引 | `_openid` + `clientId` | 升序 |
| 普通索引 | `_openid` + `updatedAt` | 升序 |

## 3. 部署云函数

1. 在开发者工具中右键 `cloudfunctions/syncRecords`
2. 选择「上传并部署：云端安装依赖」
3. 云函数运行超时建议设置为 20 秒
4. 确认 `syncRecords` 已部署成功

`syncRecords` 同时支持：

- `action: 'pull'`：按 `_openid` 拉取当前用户的云端记录
- `action: 'purge-fitness'`：删除历史上传的 `sys_fitness` 健身记录及照片
- `action: 'purge-type'`：删除某个自定义类型的历史记录及照片
- 默认 records 参数：推送本地待同步记录

修改过云函数后必须重新部署，否则双向同步会失败。

自定义类型使用客户端直接读写 `checkin_types`，不需要额外云函数；集合权限必须设置为「仅创建者可读写」。

## 4. 开启同步

打开小程序的「我的 → 设置」，会看到「云端备份」卡片：

1. 点击「去开启」
2. 确认隐私提示
3. 客户端会先拉取云端记录，再上传本地待同步记录
4. 卡片显示「已备份到云端」即完成

开启后，以下时机都会尝试双向同步：

- 微信登录成功
- App 回到前台
- 网络恢复
- 设置页点击同步
- 新增、编辑、删除记录后（先保证本地保存）

首次升级时，本地旧数据会自动迁移：

```text
poop.records.v2  ->  checkin.records.v2
poop.records.v1  ->  checkin.records.v2
checkin.records.v1 -> checkin.records.v2
```

旧数据会额外备份到：

```text
poop.records.v2.backup
poop.records.v1.backup
checkin.records.v1.backup
```

旧便便记录会自动映射为 `bowel` 类型，原 `status` 保留，原 `data` 只提取 `data.status`，其余扩展字段不再进入新结构。

## 5. 数据结构

本地记录新增字段：

| 字段 | 说明 |
| --- | --- |
| `clientId` | 客户端稳定 ID，云端幂等键 |
| `typeId` / `typeKey` | 类型 ID 和稳定 key |
| `typeName` / `typeIcon` / `typeColor` | 类型展示快照 |
| `status` | `smooth` / `normal` / `hard` |
| `value` | 数值，身高 / 体重使用 |
| `valueUnit` | `cm` / `kg` |
| `note` | 备注 |
| `photoFileId` | 云存储 fileID |
| `photoStatus` | `none` / `pending` / `uploaded` / `failed` |
| `serverId` | 云数据库文档 ID |
| `version` | 云端版本号 |
| `syncState` | `pending` / `synced` / `failed` |
| `syncedAt` | 最近同步时间 |
| `deletedAt` | 软删除时间 |

云端字段与本地基本一致，另外包含 `_openid`、`createdAt`、`updatedAt`。

## 6. 同步机制

- 同步顺序：类型 → 拉取云端记录 → 合并本地 → 推送本地待同步记录
- 云端记录按 `_openid` 拉取，云函数使用管理员权限
- 本地新增、编辑、删除后自动排入推送队列
- App 回到前台、网络恢复时自动重试
- 删除使用软删除，云端写入 `deletedAt`
- 同步通过 `clientId` + `_openid` 幂等
- 客户端时间戳更新后，云端版本号递增
- 本地 `pending` 记录时间更新时优先保留本地；云端更新时间更新时采用云端
- 拉取到云端的 `photoFileId` 后，列表和编辑页的「现场照片」会直接显示云端照片
- 云端照片可以在编辑页预览、更换或移除；移除会同步清空云端文件引用

## 7. 当前边界

- 记录和类型支持双向同步
- 照片只上传云存储，不自动下载到本地；有 `photoFileId` 时直接显示云端图片
- 多设备同时编辑按 `clientUpdatedAt` 处理，冲突时不做人工合并
- 用户换微信账号后，本地数据仍在本机，云端按 openid 隔离
- 首次拉取最多处理 2000 条记录；超出后需要后续分页游标优化

## 8. 常见问题

### 云函数 syncRecords 未部署

到开发者工具右键 `cloudfunctions/syncRecords`，选择「上传并部署：云端安装依赖」。

### 云端写入失败，请检查 records 集合

通常是集合未创建，或集合名不是 `records`。到云开发控制台创建集合并重新同步。

### 云函数执行超时

到云函数配置中把超时时间调到 20 秒，或把 `config/cloud.js` 的 `batchSize` 调小。

### Cannot find module 'wx-server-sdk'

说明云函数代码已上传，但依赖没有安装。不要只选「上传并部署：所有文件」，改用「上传并部署：云端安装依赖」；确认云函数目录里的 `package.json` 已一同上传。

### 云开发初始化失败

确认云开发已开通，且 `config/cloud.js` 的 `envId` 与控制台环境一致。

### 查看详细错误

开发者工具 Console 搜索 `cloud sync failed`；云开发控制台 → 云函数 → `syncRecords` → 日志，查看具体失败原因。

## 9. 上线前检查

- [ ] `config/cloud.js` 已填入正式环境 ID
- [ ] `records` 集合与索引已创建
- [ ] `checkin_types` 集合与索引已创建
- [ ] `users` 集合已创建，权限为仅创建者可读写
- [ ] `syncRecords` 云函数已部署
- [ ] （仅企业主体）`care` 云函数及 `care_invites` / `care_links` 集合已创建
- [ ] 云存储权限已设置，照片可正常上传和读取
- [ ] 云函数超时已调整
- [ ] 真机测试开启备份、弱网、断网、重试
- [ ] 隐私保护指引已声明相机/相册及数据用途
- [ ] 保留本地 `poop.records.v1.backup`

## 10. 回滚

- 将 `config/cloud.js` 的 `envId` 清空，即可回到纯本地模式
- 本地数据不受影响
- 云端数据可保留，后续重新配置环境后可继续使用
