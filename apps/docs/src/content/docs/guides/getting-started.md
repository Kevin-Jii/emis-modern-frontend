---
title: 本地启动
description: EMIS 后端五服务与前端应用的本地启动方式与端口。
---

## 后端

后端仓库 `emis-Unified-go`，Go 1.26。五服务可一键启动：

```bash
./start-local.sh          # 默认 all：后端 + 前端
./start-local.sh backend  # 只起后端
./start-local.sh frontend # 只起前端
```

脚本先起 platform 并等待 healthz，再起其余服务；端口占用自动跳过，日志在 `.local-logs/`，Ctrl+C 全部停止。

| 服务 | 本地端口 | 健康检查 |
| --- | ---: | --- |
| platform | 8921 | `GET /healthz`，登录页 `/login` |
| emergency | 8922 | `GET /healthz` |
| firstaid | 8923 | `GET /healthz` |
| aesthetic | 8924 | `GET /healthz` |
| forms | 8900 | `GET /healthz` |

也可以分别运行：`make run-platform`、`make run-emergency`、`make run-firstaid`、`make run-aesthetic`、`make run-forms`。启动前配置各服务 DSN、introspection 地址与服务凭据；默认配置路径 `config/config.yaml`，可用环境变量 `EMIS_AUTH_CONFIG` 覆盖。

> 登录入口在 platform：`http://127.0.0.1:8921/login`。业务前端无独立登录页，靠平台登录选项目后注入 token 与 projectId；直达业务前端会提示缺少项目上下文。

## 前端

前端仓库 `modern-monorepo`，pnpm + turbo，Node >= 20.19。

```bash
pnpm install
pnpm dev
```

| 应用 | 本地端口 |
| --- | ---: |
| vue3-web 急诊综合系统 | 8706 |
| doctor-remote 医生端 | 8710 |
| first-aid-web 急救端 | 8711 |
| dynamic-form-web 动态表单 | 8712 |
| aesthetic-web 医美端 | 8713 |
| docs 文档站 | 4321 |

构建应用前必须先构建共享包（入口指向 dist），统一走 turbo 的 `dependsOn: ^build`：

```bash
pnpm exec turbo run build --filter=@emis/emergency-suite...
```

不要直接 `pnpm --filter <app> build`，会报无法解析 `@emis/shared-store` 等共享包入口。

## 文档站

```bash
pnpm --filter @emis/docs dev    # 同步后端文档后启动，4321
pnpm --filter @emis/docs build  # 同步后端文档后构建
```
