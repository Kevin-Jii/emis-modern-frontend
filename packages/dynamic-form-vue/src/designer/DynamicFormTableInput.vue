<script setup lang="ts">
import {computed} from 'vue';
import {Delete, Plus} from '@element-plus/icons-vue';
import {
  ElButton,
  ElDatePicker,
  ElInput,
  ElInputNumber,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn
} from 'element-plus';
import {
  type DynamicFormField,
  type DynamicFormTableCellValue,
  type DynamicFormTableRow,
  type DynamicFormValue
} from './dynamic-form-types';

const props = defineProps<{
  field: DynamicFormField;
  modelValue: DynamicFormValue;
}>();

const emit = defineEmits<{change: [value: DynamicFormTableRow[]]}>();

const config = computed(() => props.field.table!);
const rows = computed<DynamicFormTableRow[]>(() => {
  if (!Array.isArray(props.modelValue)) return [];
  return props.modelValue.filter(value => value && typeof value === 'object' && !Array.isArray(value)) as DynamicFormTableRow[];
});
const locked = computed(() => props.field.disabled || props.field.readonly);

function emptyRow(): DynamicFormTableRow {
  return Object.fromEntries(config.value.columns.map(column => [column.key, column.type === 'number' ? null : '']));
}

function updateCell(rowIndex: number, key: string, value: DynamicFormTableCellValue) {
  const next = rows.value.map(row => ({...row}));
  next[rowIndex] = {...next[rowIndex], [key]: value};
  emit('change', next);
}

function addRow() {
  if (locked.value || rows.value.length >= config.value.maxRows) return;
  emit('change', [...rows.value.map(row => ({...row})), emptyRow()]);
}

function removeRow(index: number) {
  if (locked.value || rows.value.length <= config.value.minRows) return;
  emit('change', rows.value.filter((_, rowIndex) => rowIndex !== index).map(row => ({...row})));
}

</script>

<template>
  <div class="dynamic-table-input">
    <ElTable :data="rows" border size="small" empty-text="暂无明细，点击下方按钮添加">
      <ElTableColumn v-if="config.showIndex" type="index" label="序号" width="56" align="center" />
      <ElTableColumn
        v-for="column in config.columns"
        :key="column.id"
        :label="column.required ? `${column.label} *` : column.label"
        :min-width="column.width"
      >
        <template #default="{row, $index}">
          <ElInput
            v-if="column.type === 'text'"
            :model-value="String(row[column.key] ?? '')"
            :placeholder="column.placeholder"
            :disabled="locked"
            clearable
            @update:model-value="value => updateCell($index, column.key, value)"
          />
          <ElInputNumber
            v-else-if="column.type === 'number'"
            :model-value="typeof row[column.key] === 'number' ? row[column.key] : undefined"
            :disabled="locked"
            controls-position="right"
            @update:model-value="value => updateCell($index, column.key, value ?? null)"
          />
          <ElSelect
            v-else-if="column.type === 'select'"
            :model-value="String(row[column.key] ?? '')"
            :placeholder="column.placeholder || '请选择'"
            :disabled="locked"
            clearable
            @update:model-value="value => updateCell($index, column.key, String(value ?? ''))"
          >
            <ElOption v-for="option in column.options" :key="option.id" :label="option.label" :value="option.value" />
          </ElSelect>
          <ElDatePicker
            v-else
            :model-value="String(row[column.key] ?? '')"
            type="date"
            value-format="YYYY-MM-DD"
            format="YYYY-MM-DD"
            :placeholder="column.placeholder || '请选择日期'"
            :disabled="locked"
            @update:model-value="value => updateCell($index, column.key, String(value ?? ''))"
          />
        </template>
      </ElTableColumn>
      <ElTableColumn v-if="config.allowDelete && !locked" label="操作" width="64" fixed="right" align="center">
        <template #default="{$index}">
          <ElButton
            link
            type="danger"
            :icon="Delete"
            aria-label="删除明细行"
            :disabled="rows.length <= config.minRows"
            @click="removeRow($index)"
          />
        </template>
      </ElTableColumn>
    </ElTable>
    <ElButton
      v-if="config.allowAdd && !locked"
      class="add-row-button"
      :icon="Plus"
      :disabled="rows.length >= config.maxRows"
      @click="addRow"
    >添加明细</ElButton>
  </div>
</template>

<style scoped>
.dynamic-table-input { min-width: 0; }
.dynamic-table-input :deep(.el-table__cell) { padding: 5px 0; }
.dynamic-table-input :deep(.el-input-number),
.dynamic-table-input :deep(.el-select),
.dynamic-table-input :deep(.el-date-editor) { width: 100%; }
.add-row-button { width: 100%; margin-top: 8px; border-style: dashed; }
</style>
