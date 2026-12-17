---
title: 文档维护
description: EMIS Astro 文档站的同步机制与维护约定。
---

## 结构

文档站为 Astro Starlight（`apps/docs`），本地 4321，生产 18714。内容分两类：

- **手写页面**：`src/content/docs/` 下 index、guides、backend、frontend、api、maintenance，直接编辑。
- **同步页面**：`backend/reference/` 与 `frontend/reference/` 由 `scripts/sync-backend-docs.mjs` 在 dev/build 前自动生成，**不要手改**，改原始文档。

## 同步机制

`pnpm --filter @emis/docs dev|build` 先执行同步脚本：

- 后端仓库 `emis-Unified-go/docs/` → `backend/reference/`（含 overview、deploy-runbook、架构、权限、迁移等专题），`docs/openapi.yaml` → `specs/emis-openapi.yaml` 供 OpenAPI 参考页，`docs/assets/` → `public/backend-assets/`。
- 前端仓库根 `docs/` → `frontend/reference/`。
- 后端路径默认取同级目录 `../emis-Unified-go`，CI 中经 `EMIS_BACKEND_ROOT` 指向 checkout 的后端仓库；找不到时使用仓库内快照并告警。

同步时自动加 Starlight frontmatter（title 取一级标题）、重写相对链接、内嵌 Mermaid 图源。

## 更新约定

- 服务、端口、部署方式变更时，同步更新手写页面（index、guides、backend、frontend、api）与后端 `docs/` 原始文档。
- 后端 README 只保留技术栈徽标与文档索引，详细内容写进后端 `docs/`，经同步进站。
- 新增后端专题文档放 `emis-Unified-go/docs/*.md`，下次构建自动进站，无需改侧边栏（reference 自动生成）。

## 部署

推送前端仓库 master，Actions 构建文档站（含后端文档同步）并 rsync 到服务器，nginx 18714 提供服务：https://tower.usove.online:18714
