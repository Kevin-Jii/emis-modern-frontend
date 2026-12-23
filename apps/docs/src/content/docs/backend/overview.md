---
title: 后端服务总览
description: EMIS 后端五服务职责、端口、数据库与技术栈。
---

后端 Go 1.26 单 module，chi 路由，Templ 服务端渲染管理端，Casbin 权限，MySQL 8.0，goose 迁移，zap 日志。

| 服务 | 入口 | 端口 | 数据库 | 职责 |
| --- | --- | ---: | --- | --- |
| platform | `cmd/platform` | 8921 | `emis_auth` | 登录、用户、组织、项目、角色、权限、菜单、Token、JWKS、introspection、SSO、项目文件、通知、知识库、业务反向代理 |
| emergency | `cmd/emergency` | 8922 | `emis_emergency` | 院内急诊全部域 API |
| firstaid | `cmd/firstaid` | 8923 | `emis_firstaid` | 院前急救 API |
| aesthetic | `cmd/aesthetic` | 8924 | `emis_aesthetic` | 医美门诊 API |
| forms | `cmd/forms` | 8900 | `emis_forms` | 动态表单平台共享能力 |

## 认证接入

业务服务不持有签名私钥：JWKS 本地验签 + introspection 取权限（60 秒缓存），服务间 mTLS。aud 含 `emis-forms` 等各服务标识，旧 token 在新服务上线后需重新登录。

## 动态表单

动态表单已从急救域迁出为独立服务 forms（8900，独立库 `emis_forms`）：全局 `/api/v1/dynamic-forms`、项目级 `dynamic-forms` / `dynamic-form-records`（含 `first-aid/...` 旧别名）均由 forms 直服，nginx 分发到 8900，platform 代理同步指向 forms。前端组件库 `packages/dynamic-form-vue` 与之配套，后续面向第三方医院私有化交付。

## 常用地址（本地）

- 登录页：http://127.0.0.1:8921/login
- Swagger UI：http://127.0.0.1:8921/swagger/
- OpenAPI：http://127.0.0.1:8921/docs/openapi.yaml
- JWKS：http://127.0.0.1:8921/.well-known/jwks.json
- Introspection：POST http://127.0.0.1:8921/oauth2/introspect
- 健康检查：各服务 `GET /healthz`

## 代码优化现状

- 巨型文件已清零：后端无超 800 行非测试文件。
- 跨域重复 helper 收敛到 `httpresponse` / `apihelper` / `storehelper` 公共包，净删约 1500 行。
- 列表查询等骨架用泛型 helper，平行映射表合并为登记表。

## 多院区与平台数据

院区三级模型一至三期已实施：菜单院区标签与用户归属（迁移 088）、角色/部门院区限定（089）、业务数据 `campus_id` 与平台七类数据项目 + 院区隔离（090 及各业务库迁移）。当前院区经 `X-Campus-ID` 透传、服务端校验归属，汇总走 `campus:summary:read` 显式权限。详见[多院区三级模型](/guides/campus-model/)。

## 文书与护理打印

文书中心提供结构化字段契约、草稿自动保存（乐观锁）、签名定稿、修订与版本历史、续打渲染；护理四类单（入院评估/病情/交接/系统评估）统一经 `POST /nursing-management/print` 绑文书模板走后端 PDF。详见[电子病历编辑器](/guides/medical-record-editor/)。

## 桌面端版本发布

platform 托管桌面端更新：配置段 `desktop_update` + 公开接口 `GET /api/v1/desktop/version` 与签名清单 `GET /api/v1/desktop/updates/{file}`，发布改配置放清单后重启 platform。详见[认证桌面端](/guides/desktop/)。
