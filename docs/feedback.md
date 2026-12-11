# 意见与建议

## 入口

```text
我的
→ 意见与建议
→ 文字反馈
```

当前版本只支持文字反馈，不支持图片、联系方式、反馈历史或客服会话。

## 页面

- 最多 500 字
- 内容必填
- 输入内容自动保存本地草稿
- 提交成功后清空草稿
- 提交失败保留草稿

本地草稿键：

```text
checkin.feedback.draft.v1
```

## 云端集合

需要在云开发控制台创建：

```text
feedback
```

权限建议：

```text
仅创建者可读写
```

客户端直接写入，`_openid` 由云开发自动写入。

## 字段

| 字段 | 说明 |
| --- | --- |
| `_openid` | 提交人 OpenID |
| `content` | 反馈文字 |
| `appVersion` | 提交时版本 |
| `platform` | ios / android / devtools |
| `theme` | light / dark |
| `source` | 固定为 `profile` |
| `status` | `new` / `read` / `done` |
| `createdAt` | 服务端时间 |
| `updatedAt` | 服务端时间 |

## 隐私

- 不自动附带打卡记录
- 不自动附带照片
- 不自动附带手机号、年龄、头像
- 不做公开反馈墙
- 不引入评论、回复等社交能力

## 常见问题

### 提交失败

检查：

1. `feedback` 集合是否创建
2. 集合权限是否允许创建者写入
3. 云环境是否已配置并初始化

### 如何查看反馈

在微信云开发控制台打开 `feedback` 集合，按 `createdAt` 倒序查看。
