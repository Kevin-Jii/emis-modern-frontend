---
title: "动态表单平台边界"
description: "从 modern-monorepo 根目录同步的前端专题文档。"
---

<!-- 此文件由 scripts/sync-backend-docs.mjs 同步，请修改原始文档。 -->
# 动态表单平台边界

`dynamic-form-web` 是统一身份门户中的独立项目，开发端口为 `8712`，系统标识为 `dynamic-form-web`。

急诊综合系统、急救中心和动态表单平台共享：

- `@emis/dynamic-form-vue` 设计器、预览器和运行时 Schema。
- `/api/v1/projects/{projectId}/dynamic-forms` 表单定义接口。
- `/api/v1/projects/{projectId}/dynamic-form-records` 表单记录接口。
- `DYNAMIC_FORM_DESIGNER` 与 `DYNAMIC_FORM_RECORD` 权限模块。

共享的是能力和代码，不是默认共享数据。调用方必须使用当前身份门户项目的 `projectId`，服务端按该项目执行访问权、业务权限、唯一键和数据范围检查。

```text
急诊综合系统 project_id ─┐
                         ├─ @emis/dynamic-form-vue ─ 通用 REST ─ 项目隔离存储
急救中心 project_id ─────┤
                         │
动态表单平台 project_id ─┘
```

如果后续需要让动态表单平台制作一个模板并分发到急诊、急救，应实现显式的“发布到项目 / 安装模板”资源，保存来源项目、目标项目、版本和审计信息，不直接跨项目读取或修改定义。

