# 医美运营管理系统

Vue 3 独立应用，复用 `@emis/ui-vue` 的 `AdminShell` 和 `@emis/shared-store` 的认证/项目上下文。

## 运行

```bash
pnpm --filter @emis/aesthetic-web dev
pnpm --filter @emis/aesthetic-web typecheck
pnpm --filter @emis/aesthetic-web build
pnpm --filter @emis/aesthetic-web test
```

- 开发端口：`8713`
- 发布基路径：`/aesthetic/`
- 同源 API：`/api`
- 默认代理：`http://127.0.0.1:8921`

可通过 `VITE_EMIS_API_TARGET` 覆盖开发代理，通过 `VITE_EMIS_PROJECT_ID` 提供固定项目；正常入口由身份门户携带 `access_token` 和 `project_id`，Token 仅保存在 `sessionStorage`。

## API 边界

所有业务请求均进入 `/api/v1/projects/{projectId}/aesthetic/...`，不读取本地假数据。写操作沿用服务端权限、`If-Match` 乐观锁和幂等凭证；接口未部署或身份过期时，工作台显示明确的错误状态，不伪造运营指标或业务记录。

页面覆盖运营首页、客户档案与 360 时间线、客户归属与服务管家、到店接待、预约和多资源排班、咨询与治疗方案、订单收退款、治疗记录、知情同意与手写签名、随访、日结、经营报表、门店管理、导入中心以及目录/套餐/资源配置。
