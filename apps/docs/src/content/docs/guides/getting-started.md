---
title: 本地启动
description: 安装依赖、联合启动前端与文档，并连接本地 Go 服务。
---

## 环境要求

| 工具 | 要求 | 用途 |
| --- | --- | --- |
| Node.js | `>=20.19.0` | 运行前端和文档工具链 |
| pnpm | `9.5.0` | 管理 workspace 依赖 |
| Go | `1.26+` | 运行后端服务 |
| Docker Compose | 当前稳定版 | 启动 MySQL 和后端服务组 |

## 启动前端与文档

在 `modern-monorepo` 根目录执行：

```bash
pnpm install
pnpm dev
```

根命令通过 Turborepo 启动所有带 `dev` 脚本的 workspace。`@emis/docs` 属于 `apps/*`，因此文档站会与业务应用同时启动，无需再开一个命令。

| Workspace | 端口 | 说明 |
| --- | ---: | --- |
| `@emis/docs` | 4321 | 本文档站 |
| `@emis/emergency-suite` | 8706 | 急诊综合系统应用中心 |
| `@emis/doctor-app` | 8710 | 医生工作站 |
| `@emis/first-aid-web` | 8711 | 急救中心 |
| `@emis/dynamic-form-web` | 8712 | 动态表单平台 |
| `@emis/aesthetic-web` | 8713 | 医美运营管理系统 |

只启动文档：

```bash
pnpm --filter @emis/docs dev
```

## 启动 Go 后端

后端位于相邻仓库 `emis-Unified-go`。首次启动前从 `.env.example` 创建 `.env`，替换所有 `change-me` 配置，然后启动服务组：

```bash
cd ../emis-Unified-go
cp .env.example .env
make services-up
```

默认服务端口：

| 进程 | 端口 | 健康检查 |
| --- | ---: | --- |
| 平台 | 8921 | `http://127.0.0.1:8921/healthz` |
| 急诊 | 8922 | `http://127.0.0.1:8922/healthz` |
| 急救 | 8923 | `http://127.0.0.1:8923/healthz` |
| 医美 | 8924 | `http://127.0.0.1:8924/healthz` |

前端默认把 `/api` 代理到 `http://127.0.0.1:8921`。需要连接其他环境时，为对应应用设置 `VITE_EMIS_API_TARGET`。

## 后端仓库不在默认位置

文档脚本默认从 `../emis-Unified-go` 同步内容。自定义位置时传入绝对路径：

```bash
EMIS_BACKEND_ROOT=/path/to/emis-Unified-go pnpm --filter @emis/docs dev
```

找不到后端仓库时，文档站继续使用当前代码库中已同步的快照；不会阻塞前端开发。

## 构建与检查

```bash
pnpm build
pnpm typecheck
pnpm lint
```

根命令同样覆盖文档站。文档构建产物位于 `apps/docs/dist`。
