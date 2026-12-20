<script setup lang="ts">
import {ref} from 'vue';
import {ElButton, ElDropdown, ElDropdownItem, ElDropdownMenu, ElInputNumber, ElPopover} from 'element-plus';
import {
  ArrowDown, CopyDocument, Delete, Document, EditPen, Files, Lock, Minus, Plus, Printer, View
} from '@element-plus/icons-vue';
import type {DocumentRenderOptions} from './document-center-api';

const props = withDefaults(defineProps<{
  title: string;
  statusLabel: string;
  isDirty: boolean;
  isSaving: boolean;
  isRendering: boolean;
  autosaveText?: string;
  locked?: boolean;
  canSign?: boolean;
  signing?: boolean;
  revising?: boolean;
  version?: number;
  zoom: number;
  leftOpen: boolean;
  rightOpen: boolean;
}>(), {autosaveText: '', locked: false, canSign: false, signing: false, revising: false, version: undefined});
const emit = defineEmits<{
  save: [];
  sign: [];
  revise: [];
  void: [];
  copy: [];
  versions: [];
  json: [];
  print: [options: DocumentRenderOptions];
  'update:zoom': [value: number];
  'toggle-left': [];
  'toggle-right': [];
}>();

const continuationVisible = ref(false);
const sinceVersion = ref<number | undefined>(undefined);
const topBlankMm = ref(0);

function openContinuation() {
  sinceVersion.value = props.version && props.version > 1 ? props.version - 1 : props.version;
  continuationVisible.value = true;
}
function confirmContinuation() {
  continuationVisible.value = false;
  emit('print', {
    mode: 'continuation',
    sinceVersion: sinceVersion.value,
    topBlankMm: topBlankMm.value
  });
}
function stepZoom(delta: number) {
  const next = Math.round((props.zoom + delta) * 100) / 100;
  emit('update:zoom', Math.min(1.6, Math.max(0.5, next)));
}
</script>

<template>
  <div class="emr-command-bar">
    <button type="button" class="emr-icon-button" :title="leftOpen ? '收起左侧面板' : '展开左侧面板'" @click="emit('toggle-left')">
      <Files />
    </button>
    <div class="command-title">
      <strong>{{ title || '未命名文书' }}</strong>
      <span class="emr-chip" :class="{'is-locked': locked}"><Lock v-if="locked" class="chip-icon" />{{ statusLabel }}{{ version ? ` · v${version}` : '' }}</span>
      <span v-if="isDirty" class="emr-chip is-dirty">未保存</span>
      <small v-if="autosaveText">{{ autosaveText }}</small>
    </div>

    <div class="command-actions">
      <ElButton size="small" :loading="isSaving" :disabled="locked" @click="emit('save')">保存</ElButton>
      <ElButton v-if="!locked" size="small" type="primary" :loading="signing" :disabled="!canSign" @click="emit('sign')">定稿签名</ElButton>
      <ElButton v-else size="small" type="primary" :loading="revising" @click="emit('revise')">修订</ElButton>

      <ElDropdown trigger="click" @command="(command: string) => command === 'full' ? emit('print', {mode: 'full'}) : openContinuation()">
        <ElButton size="small" :icon="Printer" :loading="isRendering">
          打印<ArrowDown class="dropdown-arrow" />
        </ElButton>
        <template #dropdown>
          <ElDropdownMenu>
            <ElDropdownItem command="full">全文打印</ElDropdownItem>
            <ElDropdownItem command="continuation">续打（仅新增内容）</ElDropdownItem>
          </ElDropdownMenu>
        </template>
      </ElDropdown>
      <ElPopover v-model:visible="continuationVisible" trigger="manual" placement="bottom-end" :width="280">
        <template #reference><span class="continuation-anchor" /></template>
        <div class="continuation-form emr-shell">
          <strong>续打设置</strong>
          <label>自版本起续打
            <ElInputNumber v-model="sinceVersion" :min="1" controls-position="right" placeholder="版本号" />
          </label>
          <label>首页顶部留白（mm）
            <ElInputNumber v-model="topBlankMm" :min="0" :max="200" controls-position="right" />
          </label>
          <footer>
            <ElButton size="small" @click="continuationVisible = false">取消</ElButton>
            <ElButton size="small" type="primary" @click="confirmContinuation">开始续打</ElButton>
          </footer>
        </div>
      </ElPopover>

      <ElDropdown trigger="click">
        <ElButton size="small">更多<ArrowDown class="dropdown-arrow" /></ElButton>
        <template #dropdown>
          <ElDropdownMenu>
            <ElDropdownItem :icon="View" @click="emit('versions')">版本历史 / 修订痕迹</ElDropdownItem>
            <ElDropdownItem :icon="Document" @click="emit('json')">数据元 JSON</ElDropdownItem>
            <ElDropdownItem :icon="CopyDocument" @click="emit('copy')">复制为新文书</ElDropdownItem>
            <ElDropdownItem v-if="!locked" :icon="EditPen" @click="emit('revise')">修订</ElDropdownItem>
            <ElDropdownItem v-if="!locked" :icon="Delete" divided @click="emit('void')">作废</ElDropdownItem>
          </ElDropdownMenu>
        </template>
      </ElDropdown>

      <div class="zoom-control" role="group" aria-label="纸面缩放">
        <button type="button" class="emr-icon-button" aria-label="缩小" @click="stepZoom(-0.1)"><Minus /></button>
        <button type="button" class="zoom-value" title="恢复 100%" @click="emit('update:zoom', 1)">{{ Math.round(zoom * 100) }}%</button>
        <button type="button" class="emr-icon-button" aria-label="放大" @click="stepZoom(0.1)"><Plus /></button>
      </div>
      <button type="button" class="emr-icon-button" :title="rightOpen ? '收起右侧面板' : '展开右侧面板'" @click="emit('toggle-right')">
        <Files />
      </button>
    </div>
  </div>
</template>

<style scoped>
.emr-command-bar {
  display: flex; align-items: center; gap: 10px;
  min-height: 46px; padding: 5px 10px;
  border-bottom: 1px solid var(--emr-border);
  background: var(--emr-surface);
}
.command-title { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; }
.command-title strong { font-size: 13.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.command-title small { color: var(--emr-muted); font-size: 11px; white-space: nowrap; }
.chip-icon { width: 11px; height: 11px; }
.command-actions { display: flex; align-items: center; gap: 6px; flex: 0 0 auto; }
.command-actions .el-button + .el-button { margin-left: 0; }
.dropdown-arrow { width: 12px; margin-left: 3px; }
.continuation-anchor { display: inline-block; width: 0; height: 0; }
.continuation-form { display: grid; gap: 10px; }
.continuation-form label { display: grid; gap: 5px; color: var(--emr-muted); font-size: 12px; }
.continuation-form :deep(.el-input-number) { width: 100%; }
.continuation-form footer { display: flex; justify-content: flex-end; gap: 8px; }
.zoom-control { display: flex; align-items: center; gap: 1px; padding-left: 6px; border-left: 1px solid var(--emr-border); }
.zoom-value {
  min-width: 42px; padding: 3px 2px; border: 0; border-radius: 5px;
  color: var(--emr-muted); background: transparent; font: inherit; font-size: 11.5px; cursor: pointer;
}
.zoom-value:hover { color: var(--emr-accent); background: var(--emr-accent-soft); }
@media (max-width: 1100px) { .command-title small { display: none; } }
</style>
