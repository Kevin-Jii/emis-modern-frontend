---
title: 系统架构
description: EMIS 五服务拆分、认证、网关与部署架构。
---

## 总体形态

保持粗粒度拆分，不细拆急诊内部模块，不上 k8s / 服务网格 / gRPC，不拆仓库：

```text
浏览器 ── nginx 网关（按路由归属分发 /api）
           ├─ platform   8921  emis_auth       认证与平台能力
           ├─ emergency  8922  emis_emergency  急诊
           ├─ firstaid   8923  emis_firstaid   急救
           ├─ aesthetic  8924  emis_aesthetic  医美
           └─ forms      8900  emis_forms      动态表单
```

每个服务独立进程、独立数据库；`cmd/server` 统一进程仅作兼容入口保留，观察期满后下线。platform 内置业务反向代理同样在观察期后删除，生产流量已由 nginx 网关直达各服务。

## 认证

一套认证服务（platform）供全部业务服务共用：

- **签发**：Ed25519 JWT，claims 只含 iss/sub/aud/jti/iat/nbf/exp，权限不在 token 里；aud 按服务区分（emis-services/platform/emergency/firstaid/aesthetic/forms）。
- **验签**：业务服务先经 JWKS 本地验签（kid 缓存、未知 kid 强制刷新），明确无效直接拒绝。
- **权限**：靠 `POST /oauth2/introspect`，成功缓存 60 秒（权限回收最长延迟 60 秒），负缓存 5 秒，platform 故障时陈旧续用最长 5 分钟后 fail-closed。
- **服务间**：内网 mTLS（内部 CA、每服务证书 SAN 身份、90 天有效期、到期前 14 天自动轮换检查），浏览器不走 mTLS。
- **身份类型**：`identity.Principal` 与业务 `model.User` 解耦，转换收敛在边界。

签名私钥经环境变量 `EMIS_AUTH_SIGNING_PRIVATE_KEY` 注入，仅 platform 持有；业务容器环境中置空，进程内配置隔离清除。

## 网关

生产 nginx 按路由归属登记表分发：急诊段 → 8922、急救段 → 8923、医美 → 8924、动态表单（全局与项目级，含 `first-aid/dynamic-forms` 别名）→ 8900、其余 → 8921。通知 SSE 关闭缓冲并放宽超时。一致性测试保证 nginx 片段与代码归属登记表不漂移。

## 数据

五库独立，迁移目录按库分：platform 用根 `migrations/`，业务库用 `migrations/emergency|firstaid|aesthetic|forms`。禁止混用根迁移目录迁业务库。跨服务不直连他库，协作走 API。

## 部署

- **后端**：GitHub Actions 跑 vet/test 后矩阵构建五服务 + migrate 镜像推 GHCR（`latest` + `sha-<短哈希>`）；服务器 Podman Compose 拉取，更新须 `up -d --force-recreate`（仅 pull 后 up 不重建容器）。
- **前端**：Actions 经 turbo 构建五应用与 Astro 文档站，rsync 到服务器静态目录，nginx 按端口提供：18705/18706/18710/18711/18712/18713/18714（文档站）。
- **回滚**：保留服务器本地旧镜像与旧单进程服务，观察期满再清理。

## 公共响应

全部服务 JSON 响应统一注入 `requestId`（与访问日志一致）与毫秒级数字 `timestamp`，响应头同步 `X-Request-ID`；非 JSON、JSON 数组与 SSE 不注入。

## 多院区三级模型

同一医院多分院共用一套系统：项目 × 院区 × 菜单 / 角色 / 部门 / 数据。当前院区是会话上下文（`campusId` 参数 / `X-Campus-ID` 头），服务端校验用户归属后过滤菜单、生效角色与业务数据；未配置不收窄，跨院区汇总走显式权限 `campus:summary:read`。平台七类数据（知识库、手术/疾病字典、药品、文件、配置、数据字典）按项目 + 院区隔离。详见[多院区三级模型](/guides/campus-model/)。

## 客户端形态

- **Web 应用**：急诊 / 医生端 / 急救 / 动态表单 / 医美，同源 `/api` 经 nginx 分发。
- **认证桌面端**：Go + MyGo 原生程序（无 WebView），登录、工作台跳板、院区切换与平台管理，业务项目经系统浏览器打开。详见[认证桌面端](/guides/desktop/)。
- **电子病历编辑器**：文书中心内嵌结构化字段编辑，护理文书统一走文书模板 + 后端 PDF 管线。详见[电子病历编辑器](/guides/medical-record-editor/)。
