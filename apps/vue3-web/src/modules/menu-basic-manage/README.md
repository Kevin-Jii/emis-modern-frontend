# 基础管理模块迁移记录

模块元数据：`module_code=menu_basic_manage`、`source_prefix=menu-basic-manage`、`table_name=emis_menu_basic_manage`。

## 旧版依赖盘点

- 页面入口登记在旧版 `src/router/business-route-registry.js`，对应 `src/views/menu-basic-manage/` 下 33 条动态菜单路由。
- 字典页面为 `basic-manage-dictionary/index.vue`，旧接口位于 `src/api/menuBasicManage/basicManageDictionary/index.js`：四个写接口使用 `/emis/dictionary/*`，类型和明细查询分别是 `getDictionaryTypeList.json`、`getDictionaryInfoList.json`。
- 旧页面的操作权限来自动态菜单的按钮权限，页面本身没有独立的前端权限常量；旧代码按 `zuofeiFlag` 控制作废动作。

## 当前实现

`BasicManageDictionaryPage.vue` 使用后端已公开的管理资源契约：

- `GET /api/v1/admin/resources`：取得当前登录人的 `dictionaries` 和 `dictionary-items` 读写权限。
- `GET /api/v1/admin/dictionaries`、`GET /api/v1/admin/dictionary-items`：查询真实数据。
- `POST /api/v1/admin/dictionaries`、`POST /api/v1/admin/dictionary-items`：新增真实数据。
- `DELETE /api/v1/admin/dictionaries/{id}`、`DELETE /api/v1/admin/dictionary-items/{dict_code}`：作废真实数据。

当前 Go 存储层的 `UpdateAdminResource` 没有实现 `dictionaries` 和 `dictionary-items` 的更新分支，因此页面不提供编辑按钮，也不向未确认的旧 `/emis/...` 接口发请求。

其余旧基础管理页面的后端业务契约尚未在当前 Go API 中提供，暂不注册为可运行页面；避免用 mock 或把旧接口当作已迁移契约。表单管理、文书模板、文书打印和健康教育目录由 `menu-manage-basic` 接到已有或新增 REST，不在本模块重复实现。

`basic-manage-printer/index.vue` 在本模块也有旧动态路由。当前没有打印机配置表、目录 REST 或 OpenAPI 路径。文书打印任务和 `PrintService` 适配不能当作打印机目录，该路径继续进入基础管理迁移状态页，不复用 `/basic-doc-print`，也不调用推断打印机接口。

`documentClassification/index.vue` 在本模块也有旧动态路由。文书中心没有分类目录契约，该路径继续进入基础管理迁移状态页，不复用文书模板页，也不调用推断分类接口。

`basic-Instrument-maintenance/index.vue` 在本模块也有旧动态路由。该页与 `menu-manage-basic` 的仪器维护、仪器护理是同一组阻塞页面。当前只有设备台账 `BASIC_DEVICE` / `/equipment/devices` 契约，旧路由把 `basic-device-manage` 与仪器页分开登记，因此仪器维护继续进入基础管理迁移状态页，不复用设备台账，也不调用推断仪器接口。

`basic-manage-project` 及其 `addEdit`、`addEditPosition`、`jcInspectTab`、`jyInspectTab` 在本模块也有旧动态路由。当前没有检查检验项目目录表或目录 REST，这些路径继续进入基础管理迁移状态页，不复用患者检查检验结果，也不调用推断目录接口。
