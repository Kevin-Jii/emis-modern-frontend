# 护士工作站 `menu_workstation_nurse`

模块元数据：`source_prefix=menu-workstation-nurse`、业务表 `nurse_workstation_records`。

## 旧版登记

旧版正式导航位于 `emis-Unified/sql/emis_navigation_menus.sql`，共 18 个页面：费用撤销、医嘱执行记录、医嘱执行、医嘱拆分、计费核对、科室统计、护士交班、费用录入、文书打印、费用查询、药品交接、交接统计、输液贴、输液配方、检查查询、长期医嘱、护理统计和护理会诊。页面、正式路径、旧组件、权限模块和接口分组登记在 `nurse-workstation-contract.ts`。

本模块专属旧 API 包装文件提供 7 个接口：交班 4 个、费用查询 2 个、检查查询 1 个。页面复用的医嘱、执行、拆分、费用、交接、会诊和文书字段已经归并到 10 类受控资源；院区变体字段保存在记录的 `fields` 中，公共患者标识、业务号、时间、状态、部门、所有人和版本为独立索引列。

## 当前实现

前端 18 个菜单均接入项目级 REST：在床患者、业务记录、部门统计、创建/编辑/删除及执行、拆分、撤销、核对、完成等状态动作。列表返回后端计算的 CRUD/导出能力，页面据此显示按钮；403、409、空数据和网络错误均有独立反馈。

Go handler 要求 `moduleCode` 与资源映射一致，再按项目级 Casbin 权限位校验 Query/Create/Update/Delete/Export。查询和写入都应用部门/本人数据范围；写操作与审计同事务提交，更新、删除和状态动作使用 `version` 乐观锁。执行医嘱时会在同一事务生成执行记录。

迁移 `021_seed_nurse_workstation_menu.sql` 补齐父菜单、18 个子菜单和项目作用域权限码；`025_nurse_workstation_resources.sql` 创建护士业务记录表。外部 HIS/EMIS 数据同步仍应通过独立适配器写入这些 REST 资源，不再回退调用旧 `.json` 地址。

## 路由整合边界

`nurse-workstation-routes.ts` 提供正式路径、旧动态菜单名、组件路径和 `/nurse` 兼容路径映射。共享 `apps/vue3-web/src/main.ts` 未修改；共享 `apps/vue3-web/src/router/route-whitelist.ts` 仅需整合本模块的 route entries。
