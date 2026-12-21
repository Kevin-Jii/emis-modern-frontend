---
title: 业务应用
description: EMIS 前端应用清单、本地与生产端口。
---

| 应用 | 目录 | 本地端口 | 生产端口 | 说明 |
| --- | --- | ---: | ---: | --- |
| identity-web | （独立静态） | — | 18705 | 身份平台入口 |
| vue3-web | `apps/vue3-web` | 8706 | 18706 | 急诊综合系统，包名 `@emis/emergency-suite` |
| doctor-remote | `apps/doctor-remote` | 8710 | 18710 | 医生端 |
| first-aid-web | `apps/first-aid-web` | 8711 | 18711 | 急救端 |
| dynamic-form-web | `apps/dynamic-form-web` | 8712 | 18712 | 动态表单 |
| aesthetic-web | `apps/aesthetic-web` | 8713 | 18713 | 医美端 |
| docs | `apps/docs` | 4321 | 18714 | Astro Starlight 文档站 |

## 登录与项目上下文

业务应用无独立登录页：从 platform 登录（本地 8921/login，生产经 18705/18921）选项目后注入 token 与 projectId（sessionStorage 键 `emis.auth`，关标签页失效）。直达业务应用且无上下文时显示「缺少项目上下文」拦截页，需从认证平台重新进入。

## 接口访问

全部应用同源请求 `/api`：本地由开发代理转 platform，生产由 nginx 按路由归属分发到 emergency 8922 / firstaid 8923 / aesthetic 8924 / forms 8900 / platform 8921。前端不感知服务拆分，接口路径保持不变（含 `first-aid/dynamic-forms` 等旧别名）。

## 部署

推送前端仓库 master 后，GitHub Actions 经 turbo 构建五业务应用与文档站，rsync 到服务器 `/opt/emis-go/web/<app>/dist`，nginx 按上表端口提供静态服务。identity-web 不在前端仓库内，未纳入自动部署。

## 认证桌面端与编辑器

- **emis-desktop**（独立仓库）：原生桌面入口，登录滑块、工作台跳板、院区切换、平台管理与版本更新，跳板透传 `campus_id`。详见[认证桌面端](/guides/desktop/)。
- **电子病历编辑器**：vue3-web 文书中心，正文内嵌结构化字段、数据元面板、续打修订；护理打印统一走后端 PDF 管线。详见[电子病历编辑器](/guides/medical-record-editor/)。
- **院区上下文**：桌面端已透传当前院区；Web 业务应用透传 `X-Campus-ID` 待接入，未传时服务端不收窄。详见[多院区三级模型](/guides/campus-model/)。
