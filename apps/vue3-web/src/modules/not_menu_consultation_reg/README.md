# 会诊登记

旧版入口为 `/consultationReg`，页面来自 `src/views/not-menu-consultation-reg/index.vue`。旧接口是 `listConsutantsForSign` 和 `signConsutants`，分别对应待审签列表和提交审签。

Vue 3 页面只调用项目级 REST：

- `GET /api/v1/projects/{projectId}/consultation-registration/consultants?empid=...`
- `POST /api/v1/projects/{projectId}/consultation-registration/sign`

Go 已完成认证、项目权限和 `501 NOT_IMPLEMENTED` 边界，但旧系统没有可验证的会诊来源表、项目隔离字段或审签事务契约，因此页面展示明确的不可用状态，不填充模拟患者数据。契约确认后才能实现真实列表、金云详情和审签写入。
