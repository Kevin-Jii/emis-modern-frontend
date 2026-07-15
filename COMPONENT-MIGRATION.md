# Legacy 组件迁移

公共组件的事实来源是 `packages/ui-wc`，Vue 3 只通过 `packages/ui-vue` 提供属性绑定、事件转发和 `defineExpose` 方法映射。Web Component 不直接请求业务接口，也不读取 Vuex、Pinia 或路由状态。

## 已迁移

| legacy 组件 | Web Component | Vue 3 适配器 | 兼容契约 |
| --- | --- | --- | --- |
| `InputSearch` | `emis-input-search` | `InputSearch` | `inputValue`、`items`、`querySearch`、`selectThisRow`、分页、键盘选择 |
| `QuickSearchTableList` | `emis-quick-search-table-list` | `QuickSearchTableList` | `saveTableData`、`focusInput`、`querySearch`、`selectThisRow` |
| `DoubleBindSelect` | `emis-double-bind-select` | `DoubleBindSelect` | `selectData.wordvalue`、`selectData.valuename`、`options`、`select` |
| `DoubleBindRadio` | `emis-double-bind-radio` | `DoubleBindRadio` | `radioData.wordvalue`、`radioData.valuename`、`options` |
| `DoubleBindCheckbox` | `emis-double-bind-checkbox` | `DoubleBindCheckbox` | `boxData.wordArr`、`wordvalue`、`valuename`、扩展输入框 |
| `Pagination` | `emis-pagination` | `Pagination` | `currentPage/pageNum`、`pageSize`、`turningPage`、`turningSize` |
| `DatePicker` | `emis-date-range-picker` | `DatePicker` | `{start, end}`、`yyyy-MM-dd`、`update:date` |
| `SvgIcon` | `emis-svg-icon` | `SvgIcon` | symbol 图标和外部 URL mask |
| `PatientRegister/FormCheckbox` | `emis-form-checkbox` | `FormCheckbox` | `multiData[boxData.key]`、`checkboxChange`、`focusFirstBox` |
| `PatientRegister/FormRadio` | `emis-form-radio` | `FormRadio` | `singleData[radioData.key]`、`update:singleData` |
| `PatientRegister/AsideCard` | `emis-aside-card` | `AsideCard` | `radioData`、说明输入、`chkLvlCod` 联动清理 |
| `IframePrintTable` | `emis-iframe-print-table` | `IframePrintTable` | `title`、`tableHead`、`tableData` |
| `NRSScore` 基础交互 | `emis-nrs-score` | `NrsScore` | `scale/facial/vrs/vas/ruler/table`、`formData.nrsSco`、`assignmentScore` |
| `FallBed` | `emis-fall-bed` | `FallBed` | `score`、风险项数组、`zcddexpfMy`/`zcddexpfSco` 联动 |

## Vue 3 使用

```vue
<script setup lang="ts">
import {DoubleBindSelect, Pagination} from '@emis/ui-vue';
import type {DoubleBindData, LegacyOption, PaginationModel} from '@emis/ui-vue';

const selectData = ref<DoubleBindData>({});
const options = ref<LegacyOption[]>([]);
const page = ref<PaginationModel>({total: 0, currentPage: 1, pageSize: 15});
</script>

<template>
  <DoubleBindSelect v-model:selectData="selectData" :options="options" />
  <Pagination v-model="page" @turning-page="loadData" />
</template>
```

异步搜索通过事件 detail 中的 `resolve` 回填结果，业务请求仍由 Vue 页面负责：

```ts
function search(detail: {condition: string; config: SearchPageConfig; resolve: (result?: SearchResult) => void}) {
  api.search(detail.condition, detail.config).then(detail.resolve);
}
```

## 暂留业务宿主

以下组件含有接口、路由、Vuex、打印页面或 TinyMCE 编辑器耦合，暂不复制到公共层：

- `PatientRegister/FormMain`、`UserRegister`、`DialogWindow`、`PrintRegister`、`PrintWristband`
- `FallBedScore`、`NRSScore`、`PrintNursing`、`SvgChart`
- `Tinymce` 及其 dialog/control 子组件
- `IframePrint` 的打印宿主编排

它们的下一步迁移顺序是：先把字典和表单 schema 作为属性/插槽传入，再将无接口的展示和交互拆成 Lit 元素，最后由 Vue 3 页面负责 API、权限、路由和打印动作。`index-yw.vue`、`index-yh.vue`、`index-xh.vue` 等院区入口不会按文件一对一复制。
