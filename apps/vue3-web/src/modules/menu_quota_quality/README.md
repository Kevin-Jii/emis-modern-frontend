# 指标质量模块

模块元数据：`source_prefix=menu-quota-quality`，`table_name=emis_menu_quota_quality`。

页面入口为 `MenuQuotaQualityPage.vue`，对应认证菜单中的 `/quality/indicators` 和组件路径 `views/menu-quota-quality/index.vue`。旧版页面使用报表编号 `baobiaobh`；现代页面默认使用认证导航目录中的 `QUALITY_INDICATOR`，也支持通过 URL 的 `baobiaobh`、`reportCode` 或 `report_code` 覆盖。

专属 API 按旧版接口契约调用项目级 REST 路径：

- `GET /api/v1/projects/{projectId}/quality/init-report-page`
- `GET /api/v1/projects/{projectId}/quality/report-data`
- `GET /api/v1/projects/{projectId}/quality/report-table-data`

`emis-Unified-go` 当前只登记了菜单和报表元数据，尚未提供上述质量接口 handler。页面不会生成本地 mock 数据；后端未实现、无权限、未认证和缺少项目 ID 时会显示实际错误或上下文提示。

当前仓库要求由主会话将 `views/menu-quota-quality/index.vue` 的组件映射登记到共享 `route-whitelist.ts`，本模块不修改共享路由文件。
