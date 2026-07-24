# EMIS 编码规范

本文档根据旧版 `emis-Unified` Vue 2 项目的实际代码风格整理，并作为 Vue 3、Lit Web Components 和后续业务模块迁移的统一约束。

目标不是追求形式上的统一，而是让页面、接口、权限和院区差异可以被其他开发者快速理解、修改和验证。

## 一、基本原则

1. 先复用业务契约，再新增抽象。字段名、接口参数、权限编码和旧系统兼容路径不能随意改名。
2. 页面只负责页面编排。请求、权限、院区差异和公共交互分别放在对应边界内。
3. 一个业务能力只维护一个逻辑页面。院区差异优先使用配置、Schema、Adapter 或 Strategy。
4. 注释必须解释业务原因、约束和副作用，不能只重复代码本身。
5. 任何加载、空数据、失败、无权限和重复提交状态都必须有明确处理。
6. 代码宁可保留清晰的重复，也不要为了减少几行代码引入难以追踪的魔法逻辑。

## 二、格式与语法

### 2.1 基础格式

- 使用 2 个空格缩进，不使用 Tab。
- JavaScript、TypeScript 和 Vue SFC 脚本必须使用分号。
- JavaScript/TypeScript 字符串默认使用单引号；需要插值时使用模板字符串。
- Vue 模板属性使用双引号。
- 控制语句始终使用大括号，即使只有一行。
- 使用 `===` 和 `!==`，禁止依赖隐式类型转换。
- 默认使用 `const`，需要重新赋值时使用 `let`，禁止使用 `var`。
- 不在同一行堆叠多个变量声明或多个业务操作。
- 不在提交代码中留下无意义的 `console.log`、`debugger` 或格式化失败的代码。
- 导入顺序固定为：第三方依赖、公共包、应用内部模块、当前目录模块。

```ts
import {computed, ref} from 'vue';
import {useProjectSession} from '@emis/shared-store';
import {getPatientList} from '@/api/patients';
import PatientTable from './PatientTable.vue';
```

### 2.2 命名

| 对象 | 规范 | 示例 |
| --- | --- | --- |
| Vue 页面 | PascalCase + `Page` | `PatientListPage.vue` |
| Vue 组件 | PascalCase | `PatientFilter.vue` |
| Lit 元素 | `emis-` + kebab-case | `emis-bed-card` |
| TypeScript 类型 | PascalCase | `PatientListQuery` |
| 函数 | camelCase，动词开头 | `loadPatientList` |
| 布尔值 | `is`、`has`、`can`、`should` 开头 | `isLoading`、`canEdit` |
| 常量 | 全局不可变值使用 UPPER_SNAKE_CASE | `DEFAULT_PAGE_SIZE` |
| API 文件 | 按业务域组织，文件名使用 kebab-case | `src/api/patients.ts` |
| 院区配置 | `<domain>.config.ts` | `triage.config.ts` |
| 院区策略 | `<domain>.strategy.ts` 或 `strategies/*.strategy.ts` | `yuhuan.strategy.ts` |

不要使用 `data`、`info`、`item`、`obj`、`temp` 作为跨函数或跨组件的数据名称。循环变量可以使用 `item`，但必须在短小的局部作用域内使用。

## 三、Vue 页面规范

### 3.1 Vue 2 遗留页面

遗留 Vue 2 页面继续使用 Options API，保持以下顺序：

```vue
<template>
  <!-- 页面结构 -->
</template>

<script>
import {getPatientList} from '@/api/patients';

export default {
  name: 'PatientList',
  mixins: [],
  components: {},
  props: {},
  data() {
    return {};
  },
  computed: {},
  watch: {},
  created() {},
  mounted() {},
  methods: {}
};
</script>

<style lang="scss" scoped>
</style>
```

遗留页面可以保持现有 `Pagination`、`PageMixins` 和 Element UI 组件使用方式，但新代码不得继续复制院区页面文件。

### 3.2 Vue 3 页面

新页面使用 `<script setup lang="ts">`，按以下顺序组织：

1. 类型和第三方导入。
2. 应用公共 composable 和 API 导入。
3. 页面组件导入。
4. `defineProps`、`defineEmits`、`defineModel`。
5. 响应式状态和计算值。
6. 事件处理函数和请求函数。
7. 生命周期和 watch。

```vue
<script setup lang="ts">
import {onMounted, ref} from 'vue';
import type {PatientListQuery} from '@/api/patients';
import {getPatientList} from '@/api/patients';

const rows = ref<Patient[]>([]);
const isLoading = ref(false);
const query = ref<PatientListQuery>(createDefaultQuery());

async function loadPatientList() {
  isLoading.value = true;
  try {
    const response = await getPatientList(query.value);
    rows.value = response.data.rows;
  } finally {
    isLoading.value = false;
  }
}

onMounted(loadPatientList);
</script>
```

页面函数要表达业务意图，例如使用 `loadPatientList`、`submitRegistration`、`removePatient`，不要使用 `getData`、`handleData`、`doSubmit` 这类无法说明作用的名称。

### 3.3 模板规则

- `v-for` 必须绑定稳定的 `:key`，禁止使用数组索引作为长期列表的 key。
- 禁止在同一个元素上同时使用 `v-if` 和 `v-for`；先计算过滤结果，再循环渲染。
- 复杂表达式移到 `computed` 或方法中，模板中只保留展示逻辑。
- 表格、列表、表单和弹窗必须有稳定的尺寸约束，加载提示不能导致布局跳动。
- 事件名表达动作，例如 `@submit`、`@refresh`、`@patient-selected`，不要使用含义不明的 `@change-data`。
- 页面必须处理 `loading`、空数据、错误和无权限状态。
- 组件通过 props 接收数据，通过 emit 发送事件；不要通过 `$parent`、全局变量或隐式 DOM 查询通信。

## 四、接口与请求

### 4.1 API 模块

每个后端接口在 `src/api/<domain>/` 下维护一个明确的函数。页面不得直接调用 `axios` 或拼接后端 URL。

```ts
import request from '@/utils/request';

/**
 * 查询患者列表。
 * query 中的日期和分页字段由后端接口契约定义，调用方不得自行改名。
 */
export function getPatientList(query: PatientListQuery) {
  return request<PatientListResponse>({
    url: '/api/v1/projects/{projectId}/patients',
    method: 'get',
    params: query
  });
}
```

API 函数必须说明：

- 对应的业务动作。
- 请求方法和路径。
- 关键参数的来源或特殊格式。
- 返回数据中容易误解的字段。
- 是否依赖院区、项目或当前登录用户。

### 4.2 请求状态

- `isLoading` 必须在 `try/finally` 或等价结构中恢复。
- `catch` 不能留空。错误已经由全局拦截器处理时，也要说明原因，或只在需要局部处理时展示局部状态。
- 可取消的列表请求必须遵循公共请求工具的取消机制。
- 删除、提交、批量操作必须防止重复提交，并在成功后刷新正确的数据范围。
- 不在页面中重复注入 `access_token`、`empid`、`hospitalrdn` 等认证字段；统一由请求层处理。
- 不在前端记录密码、Token、Cookie 或完整身份证号等敏感数据。

### 4.3 响应数据

不要假设 `res.data` 一定存在。对列表、分页和可选字段使用明确的默认值，并在接口层统一响应结构。

```ts
const rows = response.data?.rows ?? [];
const total = response.data?.total ?? 0;
```

## 五、状态管理与路由

### 5.1 状态边界

- 页面临时状态放在页面或 composable 中。
- 跨页面的登录人、Token、项目会话、菜单和权限放在共享状态层。
- API 缓存、请求状态和服务端数据不要与纯 UI 状态混在同一个 store 中。
- store action 负责业务流程，组件负责触发 action 和展示结果。
- 不在组件中直接修改其他模块的内部状态。

### 5.2 动态菜单路由

- 菜单以 `GET /api/v1/projects/{projectId}/session` 的 `data.menus` 为事实来源。
- `M` 是目录，`C` 是页面，`F` 是按钮/动作；`F` 不得注册成导航路由。
- 业务页面必须登记在路由白名单或显式路由注册表中。
- 后端传来的 `component` 只能匹配预先登记的组件映射，禁止直接把任意字符串拼接成动态 import。
- `route_path` 为空或没有组件映射时，必须显示明确的缺少路由状态页。
- 路由 `name` 必须全局唯一，且使用 PascalCase。
- 路由 meta 至少包含页面标题和权限相关信息；不要在页面组件内重复解析权限字符串。

## 六、院区变体规范

旧项目中 `index-yw.vue`、`index-yh.vue`、`index-xh.vue` 等文件很多只是院区差异。新项目禁止继续按院区复制完整页面。

| 差异 | 方案 |
| --- | --- |
| 标题、字段显隐、字典、默认值 | `config.ts` |
| 字段顺序和布局 | Schema、插槽或布局配置 |
| 接口参数和 payload | Adapter |
| 校验、计算、提交流程 | Strategy |
| 完全不同的业务流程 | 单独页面，并记录拆分原因 |

```ts
const config = getModuleConfig('pre-triage-register', hospitalCode);
const strategy = getModuleStrategy('pre-triage-register', hospitalCode);

const payload = strategy.buildPayload(formData, config);
```

院区代码不能作为页面文件名的唯一差异来源。配置和策略必须有测试或至少有可复现的示例数据。

院区编码只能出现在变体映射和上下文传参边界。Vue 模板和业务控制器必须使用语义化能力，不得出现 `hospitalCode === 12` 或 `isHospital12` 一类判断。工作站患者模块的实现约定见 [`docs/workstation-patient-variants.md`](./docs/workstation-patient-variants.md)。

## 七、Lit Web Components 规范

Lit 组件是跨框架 UI 层，不是业务应用层。

### 可以放入 Lit

- 按钮、输入框、弹窗、抽屉、标签和基础表格单元。
- 床位卡、患者卡等具有稳定展示和交互契约的公共组件。
- 属性、插槽、自定义事件和可复用的视觉状态。

### 不得放入 Lit

- 院区接口请求。
- Vue Router、Pinia、Vuex 或 React Context。
- 项目权限判断和业务路由跳转。
- 某个医院独有的表单校验和流程编排。
- 依赖宿主页面 DOM 结构的全局查询。

公共组件通过属性输入，通过标准事件输出：

```ts
this.dispatchEvent(new CustomEvent('emis-patient-selected', {
  bubbles: true,
  composed: true,
  detail: {patientId: this.patientId}
}));
```

事件名必须使用 `emis-` 前缀、kebab-case，并在组件导出或 README 中说明 `detail` 结构。

## 八、注释规范

### 8.1 必须写注释的地方

- 院区差异以及为什么不能使用默认逻辑。
- 认证字段、权限位、旧接口字段的特殊含义。
- 非直观的时间、金额、体征或单位换算。
- 为兼容旧系统保留的字段、路径和行为。
- 请求取消、重复提交、缓存失效等副作用处理。
- 复杂的递归、排序、树构建和数据转换。
- 临时兼容实现，以及删除或替换它的条件。

### 8.2 注释写什么

注释优先回答“为什么这样做”“约束是什么”“什么时候可以删除”，不要复述“这一行调用了什么函数”。

```ts
// 旧 EMIS 使用 hospitalrdn 作为院区路由参数。不能改成 hospitalCode，
// 否则上虞和宁海的兼容菜单接口会返回空菜单。
const requestParams = {
  access_token: accessToken,
  hospitalrdn: hospitalRdn
};
```

### 8.3 注释格式

- 公共函数、公共类型和 API 函数使用 JSDoc，说明参数、返回值和业务约束。
- 页面内复杂逻辑使用短中文注释，放在逻辑块之前。
- TODO 必须带责任范围和完成条件，例如 `TODO(pre-triage): 接入真实分诊字典后删除兼容默认值`。
- 禁止使用“临时处理”“这里很重要”“处理数据”等没有具体信息的注释。
- 注释必须与代码同步更新；代码已变更时，旧注释必须删除或改写。
- 不在注释中写密码、Token、Cookie、真实身份证号、手机号或其他敏感信息。

## 九、样式规范

- 页面根节点使用业务域 class，例如 `.registration-general-patients`，禁止只使用 `.container`、`.box` 等泛化名称。
- 通用尺寸、颜色、间距优先使用设计 token 或公共 class。
- 组件局部样式使用 `scoped`；全局样式只能放在明确的主题或基础样式文件。
- 样式选择器不超过三层嵌套，避免通过页面结构层级绑定样式。
- 不使用 `!important` 覆盖业务样式，除非是第三方组件库的明确兼容点，并在旁边写出原因。
- 交互状态不能只依赖颜色表达，必须同时提供文字、图标、边框或状态属性。
- 表格、卡片、工具栏和按钮使用稳定尺寸，避免数据变化造成页面跳动。

## 十、测试与提交

每个业务模块至少验证：

- 默认院区和一个非默认院区。
- 加载成功、空数据、接口失败、无权限和重复提交。
- 新增、编辑、删除或提交后的刷新行为。
- 动态菜单路径、组件映射和权限过滤。
- API 请求字段、返回字段和错误响应。

提交前执行：

```bash
pnpm typecheck
pnpm lint
pnpm build
```

提交信息应说明业务范围和影响，例如：

```text
feat(pre-triage): add registration page strategy
fix(patient-list): handle empty session response
refactor(ui-wc): extract shared bed card
```

## 十一、禁止事项

- 禁止复制整个页面只修改院区后缀。
- 禁止在页面组件内直接创建 axios 请求。
- 禁止空 `catch`、静默吞错或使用 mock 数据掩盖真实接口失败。
- 禁止把按钮权限当成菜单权限，或把 `F` 类型菜单注册为页面路由。
- 禁止在前端写死当前用户、院区、项目或菜单数据作为正式逻辑。
- 禁止将 Token、密码和个人敏感信息写入日志、localStorage 或注释。
- 禁止为了抽象而抽象；抽象必须能解释清楚它消除了哪一类重复或隔离了哪一个变化点。
