# EMIS 现代化 Monorepo

这是一个独立建设的 EMIS 前端项目，基于 Vue 3 和与框架无关的 Web Components 开发。项目可以单独进行安装、开发和构建。

## 目录结构

- `apps/vue3-web`：Vue 3 + Vite 应用宿主。
- `packages/ui-wc`：基于 Lit 的自定义元素，是共享行为和样式的唯一事实来源。
- `packages/ui-vue`：Web Components 的 Vue 3 适配器。后台壳层左侧显示认证接口返回的完整菜单树，使用 Element Plus 的 `el-menu` 和 `el-sub-menu` 展开业务子页面。
- `packages/config`：共享的 TypeScript 配置。

## 常用命令

```bash
pnpm install
pnpm dev
pnpm build
pnpm typecheck
```

Vue 应用运行在 `8706` 端口。

编码规范见 [CODING_STANDARDS.md](CODING_STANDARDS.md)。它以旧版 Vue 2 项目的实际代码风格为基础，同时规定 Vue 3、Lit、动态菜单、院区变体和清晰注释的迁移边界。

路由 SQL 生成器位于业务项目的 `tools/` 目录中，因为它需要读取业务项目的 `src/views` 目录树。它不属于当前前端项目的运行时和构建依赖图。

## 建设原则

共享壳层行为、权限数据请求和跨边界事件应优先在 `packages/ui-wc` 中实现。Vue 包只保留轻量适配逻辑，左侧导航使用 Element Plus 的 `el-menu`、`el-sub-menu` 和 `el-menu-item` 渲染请求得到的菜单树。应用状态、路由和页面组合逻辑放在 `apps/vue3-web` 中。

legacy `src/components` 的公共控件迁移清单见 [`COMPONENT-MIGRATION.md`](./COMPONENT-MIGRATION.md)。已迁移控件的 Lit Web Component 是唯一实现，Vue 3 适配器不重复实现业务逻辑。

## 后台管理示例

`packages/ui-wc/src/modules/admin-shell/` 是当前项目的后台管理示例。它遵循 EMIS 后端菜单契约：顶部栏和整体壳层由共享 Web Components 提供，Vue 宿主使用 Element Plus 渲染左侧导航。菜单使用后端项目会话接口 `GET /api/v1/projects/{projectId}/session`，不使用前端固定菜单或 mock 数据。

Vue 3 开发宿主使用同源 `/api`，Vite 会将它代理到本地 EMIS Go 服务 `http://127.0.0.1:8921`，避免浏览器跨域。代理目标可通过 `VITE_EMIS_API_TARGET` 覆盖，前端 API 前缀可通过 `VITE_EMIS_API_BASE_URL` 覆盖；项目必须提供 SSO 跳转带来的 `access_token` 和 `project_id`，否则页面会显示认证或项目权限接口的真实错误。

## 后端接口契约

用户信息接口为 `GET /api/v1/auth/me`，项目菜单接口为 `GET /api/v1/projects/{projectId}/session`。两者都使用 Bearer Token，菜单从会话响应的 `data.menus` 组装为树，并过滤按钮类型菜单。宿主通过 Web Component 属性 `requestParams` 传入认证参数：

```ts
const requestParams = {
  access_token: auth.accessToken,
  empid: auth.empid,
  hospitalrdn: auth.hospitalRdn
};
```

Vue 适配器会将该对象转发给 Lit 元素，但不负责接口请求或路由转换。`access_token` 只保存在当前标签页的 `sessionStorage`，不会写入用户资料缓存。

## 后台壳层插槽与路由白名单

`AdminShell` 不生成业务页面模板。宿主通过 `brand` 插槽提供左上角系统名称，通过 `content` 插槽提供真实页面：

```vue
<AdminShell>
  <template #brand>急诊管理中心</template>
  <template #content>
    <RouterView />
  </template>
</AdminShell>
```

业务页面路径统一登记在 `apps/vue3-web/src/router/route-whitelist.ts`。未登记的菜单路径显示“缺少路由配置”404 页面；已登记但组件为 `null` 的路径显示“空空如也”状态页。两种状态页使用医疗主题图片，不再显示业务模板占位内容。

### 一级模块与业务子页面 Tab

认证菜单接口返回的树形菜单完整显示在主侧栏，父菜单可以展开和收起，子菜单直接进入对应业务页面。内容区保留已打开业务 Tab 的状态，但不改变后端返回的菜单树、不删除菜单，也不增加数量徽标。

子菜单仍然使用认证后的 `path`、`componentPath` 和项目权限，不在前端复制固定业务菜单。未登记的子页面继续显示缺少路由状态，后端没有真实接口契约的页面继续显示明确阻塞状态。

## 用户身份初始化

页面进入时，`emis-admin-shell` 请求 `GET /api/v1/auth/me`，开发环境由 Vite 代理到 `http://127.0.0.1:8921/api/v1/auth/me`，并携带 `credentials: include`。如果宿主传入 `requestParams.access_token`，请求同时使用 Bearer Token。菜单请求使用 `GET /api/v1/projects/{projectId}/session`，从 `data.menus` 组装权限树。响应兼容新接口的 `data` 结构和 RuoYi 兼容接口的 `user` 结构，壳层会统一读取 `userName`、`empName`、`deptName` 和 `hospitalName` 并显示到顶部。

壳层只将非敏感用户资料持久化到 `localStorage` 的 `emis.admin.user-profile`，不会把 access token 写入用户资料缓存。Vue 宿主会将单点登录 URL 中的 `access_token` 保存到当前标签页的 `sessionStorage`，让菜单和用户信息请求复用同一会话。兼容后端可通过 `user-info-url` 或 `VITE_EMIS_USER_INFO_URL` 切换用户信息接口。

用户信息请求成功后派发 `emis-user-loaded` 并显示登录成功提示；请求失败派发 `emis-user-error` 并显示实际错误，不再静默使用“当前用户”。项目菜单请求失败时也直接显示后端错误，不使用本地菜单数据。

## 患者列表模块

患者列表页面位于 `apps/vue3-web/src/modules/patient-list/PatientListPage.vue`，通过动态菜单路径 `patientList` 注册到宿主白名单。页面调用真实接口：

```text
GET /api/v1/projects/{projectId}/patients
GET /api/v1/projects/{projectId}/patients/fields
```

查询条件覆盖日期范围、姓名、就诊卡号、快速检索、急诊分级编码、首诊/转归编码、分科编码、已占用床位、未写病历和临时输液筛选；分页参数由后端处理，页面支持 20、50、100 条每页。字段元数据中的敏感字段不会默认渲染。当前后端只提供列表和字段接口，因此新增、编辑、删除、打印和业务抽屉操作暂不显示，待对应真实接口准备完成后再扩展。

## 挂号表单模块

截图中的挂号表单菜单已映射到以下 Vue 3 路由：

| 页面 | 路由 | 项目级登记资源 |
| --- | --- | --- |
| 犬伤注射登记 | `/registrationDogInjection` | `dog-vaccinations` |
| 犬伤门诊登记 | `/registrationDogOutpatient` | `dog-injuries` |
| 普通患者登记 | `/registrationGeneralPatients` | `general-patients` |
| 发热患者登记 | `/registrationTriageFever` | `fever-patients` |
| 传染病登记 | `/registrationTriageInfectious` | `infectious-diseases` |

页面实现位于 `apps/vue3-web/src/modules/registration/`。页面统一使用 `/api/v1/projects/{projectId}/registrations/{resource}` 的 Bearer 认证 REST 接口；字典使用 `/api/v1/projects/{projectId}/dictionaries/items`，发热页面还接入 `fever-patients/{id}/epidemiology` 流行病学子资源。开发环境可通过 `VITE_EMIS_API_TARGET` 覆盖后端代理地址。

## Dialog 与 Drawer 公共组件

`packages/ui-vue` 提供 `EmisDialog` 和 `EmisDrawer`，统一使用 EMIS 项目图标、蓝色标题栏、便捷关闭按钮和全屏切换按钮。业务页面只需要传入 `v-model` 和 `title`，内容与 `footer` 插槽保持 Element Plus 的使用方式：

```vue
<EmisDrawer v-model="visible" title="犬伤登记">
  <RegistrationForm />
  <template #footer>
    <ElButton @click="visible = false">取消</ElButton>
  </template>
</EmisDrawer>
```

全屏状态由公共组件内部维护，关闭时会自动恢复；传入 `before-close` 时，标题栏关闭按钮也会复用业务的关闭校验。

## 床位卡公共组件

床位卡组件位于 `packages/ui-wc/src/modules/bed-card/`，公共元素为 `emis-bed-card` 和 `emis-bed-card-list`。组件内部使用 TypeScript class 方法实现展示、选中、复制就诊卡号、患者信息悬浮查看和拖拽换床事件；后端查询、清空床位和换床提交由宿主处理。

Vue 宿主可以直接使用 `BedCardList`：

```vue
<BedCardList
  :beds="beds"
  room-type="rescue"
  patient-number-id="3"
  @selected="handleBedSelected"
  @drop="handleBedDrop"
  @copy-success="handleCopySuccess"
/>
```

`room-type` 支持 `rescue`、`observation`、`resuscitation`、`fever-observation`、`waiting-observation` 和 `waiting-rescue`。宿主监听 `drop` 事件后，可使用事件中的 `sourceBed.bedid`、`targetBed.bedid` 和 `sourceBed.emgSeq` 调用 `/emis/bed/changeEmgBed.json`。

## 模块命名约定

- 模块位于 `packages/ui-wc/src/modules/<domain>/` 下，页面入口文件命名为 `<domain>-page.ts`，例如 `admin-shell-page.ts`。
- 对话框位于 `<domain>/dialog/` 下，命名为 `<domain>-<purpose>-dialog.ts`。
- 抽屉位于 `<domain>/drawer/` 下，命名为 `<domain>-<purpose>-drawer.ts`。
- 如果一个模块包含多个对话框或抽屉，应为每个组件创建独立文件和自定义元素标签。不要将无关的业务对话框放进同一个 `index` 组件。
- `index.ts` 只负责注册和导出模块，不是页面组件。
- 适配器包中的 Vue 文件负责绑定属性并重新派发自定义事件；后台壳层适配器还负责渲染 Element Plus 导航桥接层。它们不应重复实现请求、对话框、抽屉或业务逻辑。

## 院区配置治理规则

业务系统中可能存在大量 `index-yw.vue`、`index-yh.vue`、`index-xh.vue`、`index-linan.vue` 等入口。这些文件很多只是为了区分院区、医院版本或历史部署分支，并不代表独立业务页面。新项目建设时不得按文件数量一对一复制页面。

### 页面归并原则

一个业务能力只保留一个逻辑页面入口。院区差异通过配置、字段 Schema 和策略适配，不通过复制完整页面解决。

```text
一个逻辑页面
  ├── 一个公共页面组件
  ├── 多个院区配置
  ├── 少量院区策略
  └── 必要时的独立特殊页面
```

建设新页面前先将现有入口按以下三类识别：

| 差异类型 | 处理方式 |
| --- | --- |
| 标题、字段显隐、字典选项、默认值 | 院区配置 |
| 表单布局、分组、列顺序、操作区 | Schema、插槽或页面布局配置 |
| 接口参数、校验规则、提交 payload | 院区 Adapter 或 Strategy |
| 完全不同的业务流程 | 独立页面，并记录拆分原因 |
| 按钮、输入框、弹窗、状态标签、基础表格 | Lit Web Components |

### 页面目录规范

公共页面按业务域组织，院区代码不能出现在公共页面文件名中：

```text
apps/vue3-web/src/modules/pre-triage/register/
  PreTriageRegisterPage.vue
  register.schema.ts
  register.config.ts
  register.strategy.ts

packages/ui-wc/src/modules/pre-triage/
  triage-patient-card.ts
  triage-level-badge.ts
```

以下命名不允许作为新的公共页面入口：

```text
index-yw.vue
index-yh.vue
index-xh.vue
index-linan.vue
```

如果确实需要院区专属逻辑，应使用明确的策略文件：

```text
strategies/
  default.strategy.ts
  yuhuan.strategy.ts
  yiwu.strategy.ts
```

### 院区配置示例

配置只描述差异，不复制页面逻辑：

```ts
export const triageConfig = {
  hospitalCode: 'YH',
  showGreenChannel: true,
  showEpidemiology: false,
  triageLevels: ['一级', '二级', '三级', '四级'],
  fields: {
    guardianInfo: false,
    contactPhone: true
  }
};
```

页面通过当前院区上下文读取配置：

```ts
const config = getModuleConfig('pre-triage-register', hospitalCode);
const strategy = getModuleStrategy('pre-triage-register', hospitalCode);
```

### 路由和数据库规则

路由表保存逻辑路由，院区差异单独保存。不要为每个院区复制一组菜单路由。

```text
emis_route
  id
  route_key
  route_path
  component_path

emis_route_variant
  id
  route_id
  hospital_code
  component_variant
  config_json
  enabled
```

规则如下：

- `emis_route` 表示一个逻辑业务能力。
- `emis_route_variant` 表示该能力在某个院区的配置或策略。
- 只有真实路径、权限范围或业务流程都不同，才创建独立逻辑路由。
- `component_variant` 只能作为兼容部署的临时字段，不能继续无限增加新的复制组件。
- 真实院区菜单必须以认证后的 `menuList` 或明确的路由映射为准，不能仅根据文件名推断。

### Web Components 边界

Lit Web Components 是跨框架 UI 的公共层，不是院区业务逻辑容器。组件可以负责展示、交互和标准事件，但不应直接请求院区业务接口或读取 Vue/React 状态。

允许放入 Web Components：

- 通用按钮、输入框、弹窗、抽屉和状态标签。
- 患者卡片、床位卡、基础表格单元等可复用交互组件。
- 统一的属性、插槽和自定义事件契约。

不允许放入 Web Components：

- 院区接口请求。
- 路由跳转和权限判断。
- 院区专属表单校验。
- Vuex、Pinia、React Context 等框架状态。
- 某个医院独有的流程编排。

### 页面建设流程

每个业务页面按以下顺序建设：

1. 识别公共逻辑、院区配置和真正的业务差异。
2. 将多个院区入口归并为一个逻辑页面。
3. 固定页面字段 Schema 和 API payload。
4. 把可跨框架复用的 UI 提取到 Lit。
5. 把院区差异实现为配置或策略。
6. 用至少两个院区配置验证同一页面，不允许只验证默认院区。
7. 确认页面与接口契约、权限和提交结果一致后，再决定是否保留或下线不再需要的兼容入口。

建设验收至少包含：

- 页面入口数量不因院区增加而线性增长。
- 同一逻辑页面只维护一份公共页面代码。
- 院区差异可以通过配置或策略追踪。
- 页面不直接依赖院区文件名判断业务行为。
- Vue 3 页面和 Lit 组件的事件、类型和错误状态均可验证。
