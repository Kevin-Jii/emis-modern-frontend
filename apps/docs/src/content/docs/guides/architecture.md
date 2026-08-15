---
title: 系统架构
description: 前端 monorepo、身份平台、业务服务与数据库之间的运行关系。
---

## 运行拓扑

```text
浏览器
  |
  +-- Vue 3 业务应用 (8706, 8710-8713)
  |      |
  |      +-- /api ----------------------------------+
  |                                                 |
  +-- Starlight 工程文档 (4321)                     |
                                                    v
                                           平台服务 (8921)
                                             |    |    |
                              反向代理 ------+    |    +------ 身份 / 权限 / 项目
                                  |               |
                     +------------+-------+       +-- 共享 MySQL
                     |                    |
                急诊服务 (8922)      急救服务 (8923)
                     |
                医美服务 (8924) ---------------------- 独立 MySQL 边界
```

平台是浏览器和旧客户端的统一入口。前端保持同源 `/api`，平台根据路径把业务请求转发到急诊、急救或医美进程。`cmd/server` 仅保留兼容入口，不是新的生产拆分目标。

## 前端分层

| 层级 | 目录 | 责任 |
| --- | --- | --- |
| 应用 | `apps/*` | 页面、路由、业务编排和宿主适配 |
| 业务插件 | `plugins/*` | 框架无关 manifest、REST 客户端和业务 Schema |
| 共享运行时 | `packages/plugin-*` | 插件契约、注册、生命周期和扩展调度 |
| UI | `packages/ui-wc`、`packages/ui-vue` | Lit 事实来源与 Vue 适配 |
| 上下文 | `packages/shared-store`、`runtime-contract` | 身份、项目和稳定业务契约 |

依赖方向保持单向：应用可以依赖包和插件；插件不能依赖具体应用；框架无关核心不能导入 Vue、Element Plus 或浏览器宿主状态。

## 后端分层

| 层级 | 代表目录 | 责任 |
| --- | --- | --- |
| 进程入口 | `cmd/platform`、`cmd/emergency`、`cmd/firstaid`、`cmd/aesthetic` | 配置、依赖装配和进程生命周期 |
| HTTP 边界 | `internal/httpapi`、`internal/aestheticapi` | 路由、认证、参数和响应契约 |
| 业务服务 | `internal/triage`、`equipment`、`registration` 等 | 用例、状态机和权限决策 |
| 数据层 | `internal/store`、`internal/aestheticstore` | MySQL 访问、事务和审计 |
| 外部集成 | `internal/integration` | MPI、HIS、LIS、PACS、CA 和打印适配契约 |
| 迁移 | `migrations`、`internal/migration` | Goose 版本、锁和兼容迁移 |

## 身份与权限

1. 平台登录后签发 Bearer Token。
2. 前端将 Token 保存在当前标签页 `sessionStorage`，不会写入持久用户资料。
3. 请求携带 `projectId` 进入项目级资源。
4. 后端执行系统/项目 RBAC、业务权限位和行级数据范围校验。
5. 业务服务之间通过 introspection 或服务凭据传递身份，不信任浏览器声明的角色。

详细规则见[后端权限模型](/backend/reference/permissions/)和[服务边界](/backend/reference/service-boundaries/)。
