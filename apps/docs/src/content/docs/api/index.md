---
title: 接口使用说明
description: EMIS API 鉴权、公共响应与服务路由说明。
---

## 鉴权

请求携带 platform 签发的 JWT：`Authorization: Bearer <token>`（也支持 query `access_token` 与 cookie `emis_access_token`，优先级依次降低）。业务服务 JWKS 本地验签 + introspection 取权限（60 秒缓存），权限回收最长延迟 60 秒。

## 公共响应

全部服务 JSON 响应统一带：

```json
{
  "requestId": "与访问日志一致的请求标识",
  "timestamp": 1797529500000
}
```

`timestamp` 为毫秒级数字时间戳。响应头同步 `X-Request-ID`。非 JSON、JSON 数组与 SSE（通知流）不注入。排查问题时提供 requestId 即可定位服务端日志。

## 路由归属

前端同源请求 `/api`，生产 nginx 按归属分发，本地经 platform 代理，路径一致：

| 路径 | 服务 |
| --- | --- |
| `/api/v1/projects/{projectId}/dynamic-forms`、`dynamic-form-records`、`/api/v1/dynamic-forms` | forms 8900 |
| 急诊各域段（registrations、triage、patients 等） | emergency 8922 |
| `first-aid` 段 | firstaid 8923 |
| 医美接口 | aesthetic 8924 |
| 其余（auth、projects、menus、notifications 等） | platform 8921 |

旧别名 `first-aid/dynamic-forms`、`first-aid/dynamic-form-records` 仍可用，由 forms 直服。

## 接口参考

- OpenAPI 参考：本站 API / OpenAPI 接口参考（由后端 `docs/openapi.yaml` 同步生成）
- Swagger UI（本地）：http://127.0.0.1:8921/swagger/
- JWKS：`/.well-known/jwks.json`
- Introspection：`POST /oauth2/introspect`（服务间调用，mTLS）
- 健康检查：各服务 `GET /healthz`
