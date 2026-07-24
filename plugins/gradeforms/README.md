# @emis/plugin-gradeforms

评分评估插件提供框架无关的 manifest、项目级 REST 客户端和组件适配器工厂。

## 公共入口

- `@emis/plugin-gradeforms`：全部公共能力。
- `@emis/plugin-gradeforms/manifest`：应用、路由、权限和组件声明。
- `@emis/plugin-gradeforms/client`：真实 `gradeform_records` REST 客户端。
- `@emis/plugin-gradeforms/adapter`：Vue、React 或 Web Components 宿主适配器工厂。

## 非浏览器宿主

相对 API 地址必须同时提供 `origin`，没有全局 `fetch` 时必须注入 `fetcher`：

```ts
const client = new GradeformsClient({
  apiBaseUrl: '/api',
  projectId: '12',
  origin: 'https://emis.example.test',
  fetcher
});
```

客户端不会构造临床 mock 数据，也不会把接口失败转换成静态成功响应。
