# 模拟登录 `not_menu_imitate_login`

模块元数据：`source_prefix=not-menu-imitate-login`、`table_name=emis_not_menu_imitate_login`。

旧版页面位于 `emis-Unified/src/views/not-menu-imitate-login/index.vue`，静态入口为 `/imitateLogin`。链接参数 `empid`、`vstCad`、`type`、`systemId` 和可选的 `mzhm` 可使用 Base64 编码。旧页面先调用 `POST /emis/emrbase/freeLogin.json` 获取免登密码，再调用 `POST /emis/emrbase/getHzxxByVstCad.json` 查询患者上下文，按业务类型跳转文书或护理页面。

当前 Go 服务无法验证外部免登密钥、HIS 患者查询和目标业务路由契约，因此没有复制旧密码登录流程，也没有生成患者或跳转数据。前端会调用真实 `POST /api/v1/projects/{projectId}/not-menu-imitate-login/entry`，后端完成认证、项目权限和字段校验后返回 `501 NOT_IMPLEMENTED`，页面明确展示阻塞原因。

权限由项目角色授权的 `IMITATE_LOGIN:ENTRY` 自定义权限提供；没有 Bearer Token 显示重新登录，没有该权限显示无权限。缺少项目或跳转参数时不会发起请求。
