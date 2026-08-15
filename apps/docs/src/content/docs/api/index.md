---
title: 接口使用说明
description: EMIS API 的入口、认证、项目隔离和两套文档入口。
---

## 文档入口

本站的“OpenAPI 接口参考”在构建时读取 `emis-Unified-go/docs/openapi.yaml`，按标签生成接口页面、Schema 和多语言请求示例。它适合搜索、阅读和代码评审。

后端运行后还可以访问：

- Swagger UI：`http://127.0.0.1:8921/swagger/`
- OpenAPI YAML：`http://127.0.0.1:8921/docs/openapi.yaml`

Swagger UI 适合针对本地服务在线调试；两处内容使用同一份 OpenAPI 源文件。

## 基础地址

OpenAPI 的 server 为 `/api`。本地开发由各 Vite 应用把 `/api` 代理到平台 `http://127.0.0.1:8921`，因此业务代码保持同源相对路径。

```text
/api/v1/auth/me
/api/v1/projects
/api/v1/projects/{projectId}/patients
```

## 认证

除登录、健康检查和明确公开的元数据外，请求通常使用 Bearer Token：

```http
Authorization: Bearer <access_token>
```

Token 由统一身份平台签发。前端只在当前标签页保存 Token，不应把 Token 传给第三方系统，也不应写入日志或持久用户资料。

## 项目隔离

项目级资源把 `projectId` 放在路径中。后端仍会把路径参数与 Token 权限、项目成员关系、业务权限位和数据范围组合校验；调用方不能只靠更换路径读取其他项目数据。

写操作可能要求：

- `If-Match` 或 `version`：乐观锁，冲突时重新读取。
- 幂等凭证：避免重试产生重复业务记录。
- 业务权限码：由服务端根据项目、模块和权限位计算。

## 错误处理

前端应保留后端返回的 HTTP 状态和业务错误语义。`401` 表示需要重新认证，`403` 表示已认证但无权限，`409` 通常表示版本或状态冲突，`501 MODULE_UNAVAILABLE` 表示迁移边界尚无可验证契约；这些状态不能用本地 mock 成功结果替代。
