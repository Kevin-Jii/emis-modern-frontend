# first-aid-web

急救中心管理系统的 Vue 3 独立应用入口。应用运行在 `8711` 端口，使用统一身份平台传入的 `access_token` 和 `project_id`，并通过同源 `/api` 访问 `emis-Unified-go`。

```bash
pnpm --filter @emis/first-aid-web dev
pnpm --filter @emis/first-aid-web build
pnpm --filter @emis/first-aid-web typecheck
```

基础路由：

- `/first-aid/dashboard`：迁移与后端能力工作台。
- `/first-aid/emergency/flows`：急诊患者流转。
- `/first-aid/emergency/triage-queue`：候诊叫号与二次分诊。
- `/first-aid/emergency/green-pathways`：绿色通道路径。
- `/first-aid/emergency/critical-values`：危急值闭环。
- `/first-aid/emergency/resuscitations`：抢救事件与复苏记录。
- `/first-aid/emergency/dispositions`：转归与床位协同。
- `/first-aid/centers/chest-pain`：胸痛患者列表、详情、登记、编辑和状态流转。
- `/first-aid/centers/stroke`：卒中患者列表、详情、登记、编辑和状态流转。
- `/first-aid/centers/trauma`：创伤患者列表、详情、登记、编辑和状态流转。
- `/first-aid/dynamic-forms`：复用 `@emis/dynamic-form-vue` 的动态表单设计器。
- `/first-aid/migration`：旧项目模块迁移状态。

旧 `emergency-vue` 的图片和 SVG 位于 `public/legacy`，保留原来源目录层级。迁移页面应按需引用，不得将旧 Vue 2 页面源码直接复制到本应用。
