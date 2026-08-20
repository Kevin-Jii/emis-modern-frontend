<script setup lang="ts">
import {
  CopyDocument,
  Delete,
  EditPen,
  PictureFilled,
  Rank
} from '@element-plus/icons-vue';
import {
  ElCheckbox,
  ElCheckboxGroup,
  ElDatePicker,
  ElInput,
  ElInputNumber,
  ElRadio,
  ElRadioGroup,
  ElSelect,
  ElSwitch,
  ElTooltip
} from 'element-plus';
import {isLayoutField, type DynamicFormField} from './dynamic-form-types';

const props = defineProps<{
  field: DynamicFormField;
  index: number;
  siblingCount: number;
  selectedFieldId: string;
  nested?: boolean;
  parentLayoutId?: string;
  parentColumnId?: string;
}>();

const emit = defineEmits<{
  select: [id: string];
  dropAt: [event: DragEvent, index: number, layoutId?: string, columnId?: string];
  move: [id: string, offset: number];
  duplicate: [id: string];
  remove: [id: string];
}>();

function startDrag(event: DragEvent) {
  event.dataTransfer?.setData('text/plain', `field:${props.field.id}`);
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
}

function bubbleDrop(event: DragEvent, index: number, layoutId?: string, columnId?: string) {
  emit('dropAt', event, index, layoutId, columnId);
}
</script>

<template>
  <div
    class="canvas-node"
    :class="{'is-nested': nested, 'is-layout-node': isLayoutField(field)}"
    :style="{gridColumn: nested ? 'auto' : `span ${field.span}`}"
  >
    <div
      class="node-drop-zone"
      @dragover.prevent
      @drop.stop="emit('dropAt', $event, index, parentLayoutId, parentColumnId)"
    />
    <article
      class="canvas-field"
      :class="{
        'is-selected': selectedFieldId === field.id,
        'is-structural': ['section', 'divider', 'layout'].includes(field.type),
        'is-layout': isLayoutField(field)
      }"
      draggable="true"
      @click.stop="emit('select', field.id)"
      @dragstart.stop="startDrag"
    >
      <div class="field-drag-handle"><Rank /></div>

      <template v-if="isLayoutField(field)">
        <header class="layout-heading">
          <span><strong>{{ field.label }}</strong><small>{{ field.layout!.columns.length }} 列 · 间距 {{ field.layout!.gap }}px</small></span>
          <em>Layout</em>
        </header>
        <div class="layout-columns" :style="{gap: `${field.layout!.gap}px`}">
          <section
            v-for="column in field.layout!.columns"
            :key="column.id"
            class="layout-column"
            :style="{gridColumn: `span ${column.span}`}"
            @dragover.prevent
            @drop.stop="emit('dropAt', $event, column.children.length, field.id, column.id)"
          >
            <header>{{ column.title }}</header>
            <div v-if="!column.children.length" class="layout-column-empty">
              拖入控件
            </div>
            <div v-else class="layout-column-list">
              <DynamicFormCanvasNode
                v-for="(child, childIndex) in column.children"
                :key="child.id"
                :field="child"
                :index="childIndex"
                :sibling-count="column.children.length"
                :selected-field-id="selectedFieldId"
                nested
                :parent-layout-id="field.id"
                :parent-column-id="column.id"
                @select="emit('select', $event)"
                @drop-at="bubbleDrop"
                @move="(id, offset) => emit('move', id, offset)"
                @duplicate="emit('duplicate', $event)"
                @remove="emit('remove', $event)"
              />
              <div
                class="node-drop-zone is-last"
                @dragover.prevent
                @drop.stop="emit('dropAt', $event, column.children.length, field.id, column.id)"
              />
            </div>
          </section>
        </div>
      </template>

      <div v-else-if="field.type === 'section'" class="canvas-section">
        <strong>{{ field.label }}</strong><span>{{ field.description }}</span>
      </div>
      <div v-else-if="field.type === 'divider'" class="canvas-divider"><span>{{ field.label === '分隔线' ? '' : field.label }}</span></div>
      <template v-else>
        <label><i v-if="field.required">*</i>{{ field.label }}<small>{{ field.key }}</small></label>
        <ElInput v-if="field.type === 'text' || field.type === 'textarea' || field.type === 'search-input'" :type="field.type === 'textarea' ? 'textarea' : 'text'" :rows="2" :placeholder="field.placeholder" disabled />
        <ElInputNumber v-else-if="field.type === 'number'" controls-position="right" disabled />
        <ElSelect v-else-if="field.type === 'select'" :placeholder="field.placeholder || '请选择'" disabled />
        <ElRadioGroup v-else-if="field.type === 'radio'" disabled>
          <ElRadio v-if="field.optionSource.type === 'dictionary'" value="__dictionary__">字典选项</ElRadio>
          <ElRadio v-for="option in field.optionSource.type === 'static' ? field.options.slice(0, 3) : []" :key="option.id" :value="option.value">{{ option.label }}</ElRadio>
        </ElRadioGroup>
        <ElCheckboxGroup v-else-if="field.type === 'checkbox'" disabled>
          <ElCheckbox v-if="field.optionSource.type === 'dictionary'" value="__dictionary__">字典选项</ElCheckbox>
          <ElCheckbox v-for="option in field.optionSource.type === 'static' ? field.options.slice(0, 3) : []" :key="option.id" :value="option.value">{{ option.label }}</ElCheckbox>
        </ElCheckboxGroup>
        <div v-else-if="field.type === 'image'" class="canvas-image-placeholder">
          <PictureFilled />
          <span>最多 {{ field.image?.maxCount || 1 }} 张 · 单张 {{ field.image?.maxSizeMb || 5 }}MB</span>
        </div>
        <div v-else-if="field.type === 'signature'" class="canvas-signature-placeholder">
          <EditPen />
          <span>手写签名区域</span>
        </div>
        <div v-else-if="field.type === 'table'" class="canvas-table-placeholder">
          <span v-for="column in field.table?.columns || []" :key="column.id">{{ column.label }}</span>
        </div>
        <div v-else-if="field.type === 'score'" class="canvas-score-placeholder"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
        <div v-else-if="field.type === 'face-score'" class="canvas-face-placeholder"><span>0</span><span>2</span><span>4</span><span>6</span><span>8</span><span>10</span></div>
        <ElDatePicker v-else-if="field.type === 'date' || field.type === 'datetime'" :type="field.type === 'datetime' ? 'datetime' : 'date'" :placeholder="field.placeholder || '请选择'" disabled />
        <ElSwitch v-else-if="field.type === 'switch'" disabled />
        <small v-if="['select', 'radio', 'checkbox', 'switch'].includes(field.type) && field.optionSource.type === 'dictionary'" class="field-source">字典 · {{ field.optionSource.dictionaryCode || '未配置编码' }}</small>
        <small v-if="field.description" class="field-description">{{ field.description }}</small>
      </template>

      <div class="field-actions">
        <ElTooltip content="上移"><button type="button" :disabled="index === 0" @click.stop="emit('move', field.id, -1)">↑</button></ElTooltip>
        <ElTooltip content="下移"><button type="button" :disabled="index === siblingCount - 1" @click.stop="emit('move', field.id, 1)">↓</button></ElTooltip>
        <ElTooltip content="复制"><button type="button" @click.stop="emit('duplicate', field.id)"><CopyDocument /></button></ElTooltip>
        <ElTooltip content="删除"><button type="button" @click.stop="emit('remove', field.id)"><Delete /></button></ElTooltip>
      </div>
    </article>
  </div>
</template>

<style scoped>
.canvas-node { min-width: 0; }
.canvas-node.is-layout-node { grid-column: 1 / -1 !important; }
.node-drop-zone { height: 8px; margin: -4px 0; border-radius: 2px; }
.node-drop-zone:hover { background: #92bcea; }
.node-drop-zone.is-last { height: 18px; margin: 0; }
.canvas-field { position: relative; min-width: 0; margin: 5px 0; padding: 11px; border: 1px solid transparent; border-radius: 5px; cursor: pointer; }
.canvas-field:hover { border-color: #bdd1e8; background: #fafcff; }
.canvas-field.is-selected { border-color: #0c68d6; background: #f6faff; box-shadow: 0 0 0 1px #0c68d6; }
.canvas-field > label { display: flex; min-width: 0; align-items: center; gap: 4px; margin-bottom: 6px; color: #344054; font-size: 11px; font-weight: 600; }
.canvas-field > label i { color: #d92d20; font-style: normal; }
.canvas-field > label small { margin-left: auto; overflow: hidden; color: #7c8998; font-size: 9px; font-weight: 400; text-overflow: ellipsis; white-space: nowrap; }
.canvas-field :deep(.el-input-number),
.canvas-field :deep(.el-select),
.canvas-field :deep(.el-date-editor) { width: 100%; }
.canvas-field :deep(.is-disabled .el-input__wrapper),
.canvas-field :deep(.el-select__wrapper.is-disabled),
.canvas-field :deep(.el-textarea.is-disabled .el-textarea__inner) { background: #fff; }
.field-description { display: block; margin-top: 5px; color: #687586; font-size: 9px; }
.field-source { display: block; width: fit-content; max-width: 100%; margin-top: 6px; overflow: hidden; padding: 2px 5px; border-radius: 3px; color: #315f91; background: #e8f1fb; font-size: 9px; text-overflow: ellipsis; white-space: nowrap; }
.canvas-image-placeholder { display: flex; min-height: 58px; align-items: center; justify-content: center; gap: 7px; border: 1px dashed #b8c5d3; border-radius: 5px; color: #657587; background: #f8fafc; font-size: 10px; }
.canvas-image-placeholder svg { width: 18px; color: #4f80b5; }
.canvas-signature-placeholder { display: grid; min-height: 72px; place-content: center; justify-items: center; gap: 6px; border: 1px solid #b8c5d3; border-radius: 5px; color: #526375; background: linear-gradient(to bottom, #fff 0 71%, #d8e0e5 72%, #fff 73%); font-size: 10px; }
.canvas-signature-placeholder svg { width: 20px; color: #315f91; }
.canvas-table-placeholder { display: grid; min-height: 64px; grid-template-columns: repeat(auto-fit, minmax(90px, 1fr)); border: 1px solid #ccd7e2; background: #fff; }
.canvas-table-placeholder span { padding: 7px 8px; border-right: 1px solid #dbe3ea; color: #526174; background: #f5f8fa; font-size: 9px; font-weight: 650; }
.canvas-score-placeholder { display: grid; grid-template-columns: repeat(11, minmax(0, 1fr)); align-items: center; padding: 12px 6px; }
.canvas-score-placeholder::before { grid-column: 1 / -1; grid-row: 1; height: 5px; border-radius: 3px; background: linear-gradient(90deg, #71ad4d 0 30%, #e1ad3c 30% 60%, #d85f36 60%); content: ''; }
.canvas-score-placeholder i { z-index: 1; grid-row: 1; width: 5px; height: 5px; justify-self: center; border-radius: 50%; background: #fff; }
.canvas-face-placeholder { display: flex; flex-wrap: wrap; gap: 7px; }
.canvas-face-placeholder span { display: grid; width: 28px; height: 28px; place-items: center; border: 1px solid #b7c7d7; border-radius: 50%; color: #526174; background: #fff8e7; font-size: 8px; }
.field-drag-handle { position: absolute; top: 50%; left: -9px; z-index: 1; display: none; width: 16px; height: 28px; align-items: center; justify-content: center; border: 1px solid #c7d7e9; border-radius: 4px; color: #536273; background: #fff; transform: translateY(-50%); cursor: grab; }
.field-drag-handle svg { width: 11px; }
.canvas-field.is-selected > .field-drag-handle { display: flex; }
.field-actions { position: absolute; top: -14px; right: 5px; z-index: 2; display: none; align-items: center; overflow: hidden; border: 1px solid #bed0e4; border-radius: 4px; background: #fff; box-shadow: 0 2px 5px rgb(16 24 40 / 10%); }
.canvas-field.is-selected > .field-actions { display: flex; }
.field-actions button { display: grid; width: 27px; height: 25px; place-items: center; padding: 0; border: 0; border-right: 1px solid #e1e7ed; color: #536273; background: #fff; cursor: pointer; }
.field-actions button:last-child { border-right: 0; color: #c43232; }
.field-actions button:hover { background: #f1f6fb; }
.field-actions button:disabled { color: #c3cad1; cursor: not-allowed; }
.field-actions svg { width: 13px; }
.canvas-section { display: flex; align-items: baseline; gap: 10px; padding-bottom: 7px; border-bottom: 1px solid #dfe5ec; }
.canvas-section strong { font-size: 13px; }
.canvas-section span { color: #687586; font-size: 10px; }
.canvas-divider { display: flex; align-items: center; min-height: 12px; color: #687586; font-size: 9px; }
.canvas-divider::before,
.canvas-divider::after { height: 1px; flex: 1; background: #e2e7ec; content: ''; }
.canvas-divider span { padding: 0 8px; }
.canvas-field.is-layout { padding: 10px; border-color: #b9c8d8; background: #f8fafc; }
.canvas-field.is-layout.is-selected { border-color: #0c68d6; background: #f4f9ff; }
.layout-heading { display: flex; min-height: 28px; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
.layout-heading > span { display: flex; min-width: 0; align-items: baseline; gap: 8px; }
.layout-heading strong { color: #344054; font-size: 11px; }
.layout-heading small { color: #687586; font-size: 9px; }
.layout-heading em { padding: 2px 5px; border-radius: 3px; color: #315f91; background: #e8f1fb; font-size: 8px; font-style: normal; }
.layout-columns { display: grid; grid-template-columns: repeat(24, minmax(0, 1fr)); min-width: 0; }
.layout-column { min-width: 0; min-height: 98px; padding: 7px; border: 1px dashed #aebdcd; border-radius: 4px; background: #fff; }
.layout-column > header { margin-bottom: 5px; color: #687586; font-size: 9px; }
.layout-column-empty { display: grid; min-height: 60px; place-items: center; color: #687586; font-size: 10px; }
.layout-column-list { display: grid; min-width: 0; }
.is-nested .canvas-field { margin: 3px 0; padding: 8px; border-color: #e0e6ec; background: #fff; }
.is-nested .canvas-field.is-selected { border-color: #0c68d6; background: #f6faff; }
.is-nested .node-drop-zone { height: 6px; }

@media (max-width: 720px) {
  .layout-columns { grid-template-columns: minmax(0, 1fr); gap: 8px !important; }
  .layout-column { grid-column: 1 / -1 !important; }
}
</style>
