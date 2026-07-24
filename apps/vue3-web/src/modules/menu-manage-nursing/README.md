# 护理管理 `menu_manage_nursing`

模块元数据：`source_prefix=menu-manage-nursing`、`table_name=emis_menu_manage_nursing`。

## 应用归属

护理管理入口、护理评估、护理记录、护理交接、系统评估、护理单链接和毒麻药品登记统一归属“护士工作站”应用，不再作为独立应用目录展示。页面保留原有路由和权限模块，避免旧深链与角色授权失效；患者级护理单仍需从护士工作站选择患者后进入。

已有数据库可执行 `docs/sql/move-nursing-menus-to-nurse-workstation.sql` 完成目录迁移。脚本在护理管理没有剩余菜单时自动停用空应用。

旧版入口来自 `emis-Unified/src/views/menu-manage-nursing/`，动态路由和院区变体来自 `emis-Unified-go/migrations/002_emis_routes.sql`。旧版共注册 87 个组件路径，但多数 `index-yw.vue`、`index-yh.vue`、`index-xh.vue` 只是院区变体；Vue 3 通过 `nursing-management-routes.ts` 归并到四类页面，不按院区复制页面。

已实现：

- `NursingManagementPage.vue`：护理管理入口与患者上下文提示。
- `NursingRecordsPage.vue`：按旧路径自动归并病情护理记录、交接单/告知书和毒麻药品登记，使用真实 legacy API 查询和删除。
- `NursingAssessmentPage.vue`：入院护理评估单只读字段和系统评估列表，使用真实 legacy API。
- `NursingThirdLinkPage.vue`：旧版外链没有可验证的固定目标，明确显示阻塞状态，不生成外部跳转。

真实接口契约保存在 `nursing-api.ts`：

- `/emis/hlpg/getEmisHljldList.json`、`/emis/hlpg/deleteEmisHljldByBqhiSeq.json`
- `/emis/nrsconsent/selectEmisNrsConsentInfList.json`、`/emis/nrsconsent/deleteEmisNrsConsentInfById.json`
- `/emis/burlap/burlapDrugList`、`/emis/burlap/delBurlapDrug`
- `/emis/hlpg/selectRuYuanHlpgByEmgSeq.json`
- `/emis/xtpg/getEmisXtpgListByEmgSeq.json`、`/emis/xtpg/deleteEmisXtpgByXtpgSeq.json`

Go 后端当前只保留这些 `/emis` 路径的兼容分发，护理业务本身尚未接入，未迁移接口会返回真实 `501`。本模块不提供 mock 数据，也不把错误响应转成成功状态。

共享路由整合：主会话应将 `nursingManagementRouteEntries` spread 到 `apps/vue3-web/src/router/route-whitelist.ts`；本模块没有修改该共享文件，也没有修改 `main.ts`。
