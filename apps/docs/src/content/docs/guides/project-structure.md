---
title: 目录与边界
description: EMIS 前后端仓库目录结构与服务边界约定。
---

## 后端 emis-Unified-go

```text
cmd/
  platform/    统一身份平台 8921
  emergency/   急诊 8922
  firstaid/    急救 8923
  aesthetic/   医美 8924
  forms/       动态表单 8900
  migrate/     goose 迁移工具
  server/      统一进程兼容入口（观察期后下线）
internal/
  identity/    认证校验（Principal、JWKS、introspection 缓存、mTLS）
  platformauth/ JWT 签发与 JWKS
  httpapi/     platform/emergency 装配与路由
  *api/        各域 handler（如 formsapi、firstaidapi、aestheticapi）
  *store/      各域仓储（如 formsstore、firstaidstore）
  apihelper/   跨域 API 公共 helper
  storehelper/ 跨域仓储公共 helper（scope、分页、泛型查询）
  httpresponse/ 公共响应中间件与 helper
  architecture/ 架构边界测试（禁止跨域 import）
migrations/    platform 迁移；emergency|firstaid|aesthetic|forms 子目录为各业务库迁移
deploy/        Dockerfile、Compose、nginx 片段、证书脚本、Runbook
docs/          后端专题文档（同步进 Astro 文档站）
```

边界约定：

- 新能力必须归入明确服务，不扩充统一进程。
- 域代码按「模型包 + api 包 + store 包」组织，跨域重复模式收敛到 `apihelper` / `storehelper` / `httpresponse`，语义不同的变体不强行合并。
- 单文件控制在约 800 行内，巨型文件按域拆分。
- 路由归属登记表是唯一事实源，nginx 片段与之一致性测试锁定。

## 前端 modern-monorepo

```text
apps/
  vue3-web/         急诊综合系统（@emis/emergency-suite）8706
  doctor-remote/    医生端 8710
  first-aid-web/    急救端 8711
  dynamic-form-web/ 动态表单 8712
  aesthetic-web/    医美端 8713
  docs/             Astro Starlight 文档站 4321
packages/
  shared-store/     共享状态（含 auth store）
  dynamic-form-vue/ 动态表单组件库
  ui-vue/ ui-wc/    UI 组件
  plugin-*/ runtime-contract/  插件与运行时契约
```

前端约定：

- 页面逻辑拆 composables（`composables/use*.ts` + `*-shared.ts`），页面只做装配与模板，单文件约 800 行内。
- 全部应用同源 `/api` 访问后端，生产经 nginx 分发，前端不感知服务拆分。
- 构建走 turbo 先构建共享包。
