# 护士工作站 `menu_workstation_nurse`

模块元数据：`source_prefix=menu-workstation-nurse`、业务表 `nurse_workstation_records`。

## 旧版登记

旧版正式导航位于 `emis-Unified/sql/emis_navigation_menus.sql`，共 18 个页面：费用撤销、医嘱执行记录、医嘱执行、医嘱拆分、计费核对、科室统计、护士交班、费用录入、文书打印、费用查询、药品交接、交接统计、输液贴、输液配方、检查查询、长期医嘱、护理统计和护理会诊。页面、正式路径、旧组件、权限模块和接口分组登记在 `nurse-workstation-contract.ts`。

本模块专属旧 API 包装文件提供交班、费用查询和检查查询接口。页面复用的医嘱、执行、拆分、费用、交接、会诊和文书字段归并到 10 类受控资源；输液贴不放入通用 `fields`，使用独立 HIS 与 PrintService 契约。

## 当前实现

前端 16 个通用菜单接入项目级在床患者、业务记录、部门统计、创建/编辑/删除及状态动作。文书打印复用 `DocumentPlatformPage.vue` 的服务端 PDF 渲染、预览和浏览器打印流程；输液贴由 `InfusionLabelsPage.vue` 独立实现患者/床位筛选、打印状态和执行日期查询、卡片选择/全选、处方二维码、拖拽排序、PDF 预览和打印任务。列表返回后端计算的权限；页面处理 loading、空数据、403、503、网络错误和重复提交。

护理管理入口和 6 个护理单菜单也归属本应用。它们继续使用原 `menu_manage_nursing` 路由与权限模块；患者级菜单不直接显示在顶部导航中，而是从已选择患者的护理单入口进入。已有数据库通过 `docs/sql/move-nursing-menus-to-nurse-workstation.sql` 更新应用归属。

Go handler 要求 `moduleCode` 与资源映射一致，再按项目级 Casbin 权限位校验 Query/Create/Update/Delete/Export。查询和写入都应用部门/本人数据范围；写操作与审计同事务提交，更新、删除和状态动作使用 `version` 乐观锁。执行医嘱时会在同一事务生成执行记录。

输液贴专用 REST 固定使用 `NURSE_INFUSION_LABEL`：GET 使用 Query，PATCH 排序使用 Update，POST 预览/打印使用 Export。后端向 HIS 传递当前项目和行级范围并复核每一行；排序和打印前重新查询处方。只有幂等列表读取允许重试，排序、打印提交和已打印标记只执行一次。未配置外部 Adapter 时返回 `503 EXTERNAL_SYSTEM_UNAVAILABLE`，前端不显示假标签。

迁移 `021_seed_nurse_workstation_menu.sql` 补齐父菜单、18 个子菜单和项目作用域权限码；`025_nurse_workstation_resources.sql` 创建护士业务记录表；`052_infusion_label_component.sql` 将输液贴菜单改为 `nurse-infusion-labels` 组件键。外部 HIS/EMIS 数据同步通过类型安全 Adapter 接入，不回退旧 `.json` 地址。

## 路由整合边界

`nurse-workstation-routes.ts` 提供正式路径、旧动态菜单名、组件路径和 `/nurse` 兼容映射，其中文书打印在通用护士页面内异步解析到 `DocumentPlatformPage.vue`，输液贴统一解析到 `InfusionLabelsPage.vue`。应用中心通过 `application-registry.ts` 的显式组件白名单解析 `nurse-infusion-labels`，不会执行后端返回的任意组件路径。
