# 嵌入页面打印 `not_menu_iframe_print`

模块元数据：`source_prefix=not-menu-iframe-print`、`table_name=emis_not_menu_iframe_print`。

旧版 `/iframePrint` 没有业务查询接口。父页面通过隐藏 iframe 传入克隆后的 HTML，再调用浏览器 `print()`；本 Vue 3 页面保留这个客户端边界，接收同源 `postMessage`：

```ts
iframe.contentWindow?.postMessage({
  type: 'emis-iframe-print',
  payload: {html, styles, title, autoPrint: true}
}, window.location.origin);
```

能力检查使用 `GET /api/v1/projects/{projectId}/not-menu-iframe-print/capability`。由于旧系统没有可验证的服务端打印数据契约，Go 服务在权限通过后明确返回 `501 MODULE_UNAVAILABLE`，不会生成或伪造打印业务数据。客户端仍可在该状态下接收父页面 HTML。

共享路由整合由主会话在 `route-whitelist.ts` 追加 `/iframePrint`、`/not-menu-iframe-print` 及旧组件路径映射；`main.ts` 不需要增加独立业务路由。
