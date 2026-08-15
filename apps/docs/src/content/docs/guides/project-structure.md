---
title: 目录与边界
description: modern-monorepo 和 emis-Unified-go 的关键目录及代码所有权。
---

## 前端代码库

```text
modern-monorepo/
  apps/                 可独立开发和部署的业务应用
  packages/             共享契约、运行时、状态和 UI
  plugins/              框架无关业务插件
  docs/                 现有业务与迁移专题文档
  apps/docs/            Starlight 统一文档站
  pnpm-workspace.yaml   workspace 范围
  turbo.json            构建与开发任务图
```

新增业务页面优先放在拥有该工作流的应用内。只有真实跨应用复用且边界稳定的能力，才进入 `packages` 或 `plugins`。

## 后端代码库

```text
emis-Unified-go/
  cmd/                  平台与业务进程入口
  internal/             HTTP、领域服务、存储和集成适配器
  frontend/             Templ 管理端和嵌入静态资源
  docs/                 Markdown 与 OpenAPI 源文件
  migrations/           共享库和医美独立库迁移
  scripts/              热更新与开发数据工具
```

后端文档源文件始终在 Go 仓库维护。`apps/docs/src/content/docs/backend/reference` 是生成快照，不应手工编辑。

## 所有权规则

| 变更 | 应修改的位置 |
| --- | --- |
| 业务页面和路由 | 对应 `apps/<app>/src` |
| 跨应用 Vue 组件 | `packages/ui-vue`，底层公共行为优先进入 `ui-wc` |
| 插件 manifest 或框架无关客户端 | `plugins/<domain>` |
| 稳定页面/API 契约 | `packages/runtime-contract` |
| API 行为与权限 | Go 业务服务和 HTTP 层 |
| API 机器契约 | `emis-Unified-go/docs/openapi.yaml` |
| 架构与后端专题说明 | `emis-Unified-go/docs/*.md` |
| 本站信息架构和导读 | `apps/docs/src/content/docs` |
