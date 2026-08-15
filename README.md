# EMIS 现代化 Monorepo

这是一个独立建设的 EMIS 前端项目，基于 Vue 3 和与框架无关的 Web Components 开发。项目可以单独进行安装、开发和构建。

## 目录结构

- `apps/vue3-web`：急诊综合系统应用中心。根路径展示可访问应用，进入应用后只显示该应用自己的左侧菜单。
- `apps/doctor-remote`：医生工作站独立构建入口，可单独部署；同一页面也可由应用中心直接加载。
- `apps/first-aid-web`：急救中心管理系统独立应用，承接旧 `emergency-vue` 的分阶段迁移。
- `apps/dynamic-form-web`：动态表单平台独立应用，为急诊、急救及后续业务项目提供共享表单能力。
- `apps/aesthetic-web`：医美运营管理系统独立应用，覆盖客户、预约、咨询、收银、治疗、随访、日结、报表、导入和资源配置工作台。
- `plugins`：框架无关的业务插件；评分评估是首个接入插件运行时的业务模块。
- `packages/plugin-contract`：插件 manifest、路由、权限、宿主上下文、适配器和生命周期契约。
- `packages/plugin-runtime`：插件注册、校验、启停、卸载和跨框架组件解析器。
- `packages/dynamic-form-vue`：动态表单设计、预览、记录展示和本地/远程仓储适配器。
- `packages/runtime-contract`：医生工作站等业务应用的稳定页面与接口契约。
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

急诊综合系统应用中心运行在 `8706` 端口，医生工作站独立构建入口运行在 `8710` 端口，急救中心管理系统运行在 `8711` 端口，动态表单平台运行在 `8712` 端口，医美运营管理系统运行在 `8713` 端口并使用 `/aesthetic/` 发布基路径。Starlight 工程文档运行在 `4321` 端口；执行根目录 `pnpm dev` 时会与所有业务应用一同启动。

统一工程文档位于 `apps/docs`，内容覆盖前端架构、应用与共享包、Go 后端专题文档，以及从后端 OpenAPI 规范自动生成的接口参考。后端仓库默认位于相邻目录 `../emis-Unified-go`；文档启动和构建前会自动同步该仓库的 `docs/*.md`、`docs/openapi.yaml` 与 `frontend/static/favicon-192.png`。只启动文档可执行：

```bash
pnpm --filter @emis/docs dev
```

编码规范见 [CODING_STANDARDS.md](CODING_STANDARDS.md)。它以旧版 Vue 2 项目的实际代码风格为基础，同时规定 Vue 3、Lit、动态菜单、院区变体和清晰注释的迁移边界。

插件开发和宿主接入规则见 [`plugins/README.md`](./plugins/README.md)。插件核心通过 `@emis/plugin-contract` 与宿主通信，不能直接依赖 Vue、Element Plus 或主应用路由。

路由 SQL 生成器位于业务项目的 `tools/` 目录中，因为它需要读取业务项目的 `src/views` 目录树。它不属于当前前端项目的运行时和构建依赖图。

## 应用中心边界

认证平台只负责登录、用户身份、项目授权和进入急诊综合系统，不负责维护急诊内部的应用中心。`apps/vue3-web/src/application-registry.ts` 是当前急诊应用与应用菜单的配置入口：

- 医生工作站：医嘱管理、医嘱撤销、费用撤销。
- 护士工作站：医嘱执行、计费、交班、文书、统计，以及护理评估、护理记录等患者护理单。
- 文书管理：临床文书、文书模板、打印任务。
- 系统设置：业务字典、设备维护、人员维护。

每个应用拥有独立菜单数组和默认入口。应用内壳层固定左侧菜单与顶部栏，只允许内容区滚动；切换应用必须先返回应用中心。不能把认证平台的整棵项目菜单直接渲染为某个应用的菜单。

菜单支持内部页面和外部系统两种入口。外部系统入口使用 `external-link` 组件标识，目标地址与参数映射以受控格式保存在现有 `path` 字段中；至少配置一个可解析参数后菜单才允许点击，并始终通过新页面打开。前端不会把当前 Bearer Token 传给第三方，跨系统单点登录必须由后端换取短期、限定受众的跳转凭证。

共享壳层行为、权限请求和跨边界事件优先在 `packages/ui-wc` 中实现。具体业务页面和应用组合逻辑放在 `apps/vue3-web` 中。

legacy `src/components` 的公共控件迁移清单见 [`COMPONENT-MIGRATION.md`](./COMPONENT-MIGRATION.md)。已迁移控件的 Lit Web Component 是唯一实现，Vue 3 适配器不重复实现业务逻辑。

## 认证与项目上下文

应用中心使用同源 `/api`，Vite 默认代理到 `http://127.0.0.1:8921`。认证平台进入急诊综合系统时继续使用现有 `access_token`、`project_id` 和 `systemid` 参数；应用中心读取后保存到当前会话，并从地址栏移除 Token。

用户信息来自 `GET /api/v1/auth/me`，项目列表来自 `GET /api/v1/projects`。业务页面继续调用 `/api/v1/projects/{projectId}/...`，所有数据和权限仍由后端按 `projectId` 校验。应用注册表只负责急诊内部的信息架构，不能替代服务端按钮权限或数据范围校验。

急诊综合系统、急救中心、动态表单平台和医美运营管理系统是身份门户中的独立项目。医美应用复用统一认证和项目上下文，所有业务请求进入 `/api/v1/projects/{projectId}/aesthetic/...`；表单定义和业务记录仍按调用方 `projectId` 隔离，不允许项目间隐式读取。

## 后端接口契约

用户信息接口为 `GET /api/v1/auth/me`。业务页面使用 Bearer Token 调用项目级接口；应用中心和应用菜单由前端应用注册表负责，后端仍对每个业务请求执行权限和数据范围校验。旧 Web Component 宿主仍可通过 `requestParams` 传入兼容认证参数：

```ts
const requestParams = {
  access_token: auth.accessToken,
  empid: auth.empid,
  hospitalrdn: auth.hospitalRdn
};
```

Vue 适配器会将该对象转发给 Lit 元素，但不负责接口请求或路由转换。`access_token` 只保存在当前标签页的 `sessionStorage`，不会写入用户资料缓存。

## 应用路由

应用菜单中的每个路径直接绑定实际 Vue 页面组件。根路径 `/` 为应用中心；业务路径由 `application-registry.ts` 解析到所属应用。未知路径回到应用中心，不会沿用其他应用的菜单。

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

工作站患者模块已落地可运行的院区变体解析器，配置优先级、现有院区矩阵和扩展步骤见 [`docs/workstation-patient-variants.md`](./docs/workstation-patient-variants.md)。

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
