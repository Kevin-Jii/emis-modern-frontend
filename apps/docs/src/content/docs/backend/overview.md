---
title: Go 服务总览
description: emis-Unified-go 的进程、统一入口、数据边界和文档来源。
---

后端仓库 `emis-Unified-go` 正从模块化单体迁移为粗粒度服务。浏览器仍通过平台 `8921` 访问统一入口，平台负责身份、权限、项目目录和业务反向代理。

## 进程

| 进程 | 入口 | 默认端口 | 当前职责 |
| --- | --- | ---: | --- |
| 平台 | `cmd/platform` | 8921 | 登录、用户、组织、项目、权限、Token、JWKS、introspection 和反向代理 |
| 急诊 | `cmd/emergency` | 8922 | 院内急诊 API |
| 急救 | `cmd/firstaid` | 8923 | 院前急救 API |
| 医美 | `cmd/aesthetic` | 8924 | 医美业务 API 与独立数据边界 |

`cmd/server` 是统一进程兼容入口，不作为新的生产拆分目标。

## 关键地址

| 能力 | 地址 |
| --- | --- |
| 登录页 | `http://127.0.0.1:8921/login` |
| Swagger UI | `http://127.0.0.1:8921/swagger/` |
| OpenAPI 原文 | `http://127.0.0.1:8921/docs/openapi.yaml` |
| JWKS | `http://127.0.0.1:8921/.well-known/jwks.json` |
| Token introspection | `POST http://127.0.0.1:8921/oauth2/introspect` |

## 数据边界

平台、急诊和急救目前通过受控的共享存储装配逐步拆分。医美使用独立 DSN、迁移目录和 Goose 台账。只有平台进程执行共享库迁移、Seed 和兼容写入，业务进程不能隐式接管平台迁移责任。

## 文档来源

- `docs/*.md`：架构、权限、业务契约和迁移状态；同步到本站“后端专题文档”。
- `docs/openapi.yaml`：机器可读接口事实来源；生成本站“OpenAPI 接口参考”。
- `/swagger/`：后端运行时提供的 Swagger UI，用于在线调试。

本站不会反向修改 Go 仓库。专题内容或接口变化应先更新后端源文件，再执行文档同步。
