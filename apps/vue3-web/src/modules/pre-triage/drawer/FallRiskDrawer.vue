<script setup lang="ts">
import {ref, watch} from 'vue';
import {EmisDrawer, FallBed} from '@emis/ui-vue';
import {ElButton} from 'element-plus';

type Props = {
  modelValue: boolean;
  data: Record<string, unknown>;
};

const props = defineProps<Props>();
const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  confirm: [patch: Record<string, unknown>];
}>();
const draft = ref<Record<string, unknown>>({zcddexpfMy: '', zcddexpfSco: ''});

// 将旧版数组或逗号分隔值统一转换为 FallBed 使用的逗号分隔字段。
function selectedRiskCodes(value: unknown) {
  const values = Array.isArray(value) ? value : String(value ?? '').split(',');
  return [...new Set(values.map(item => String(item).trim()).filter(Boolean))].join(',');
}

// 从主表单复制跌倒风险字段到独立草稿，防止抽屉编辑污染传入数据。
function hydrateDraft() {
  draft.value = {
    zcddexpfMy: selectedRiskCodes(props.data.zcddexpfMy),
    zcddexpfSco: props.data.zcddexpfSco ?? ''
  };
}

// 每次打开抽屉时重新读取主表单，取消后再次打开不会出现脏草稿。
watch(() => props.modelValue, visible => {
  if (visible) hydrateDraft();
}, {immediate: true});

// 接收 FallBed Web Component 包装层的变更，只保留本抽屉负责的两个字段。
function updateDraft(value: Record<string, unknown>) {
  draft.value = {
    zcddexpfMy: selectedRiskCodes(value.zcddexpfMy),
    zcddexpfSco: value.zcddexpfSco ?? ''
  };
}

// 关闭高危跌倒抽屉，不提交草稿数据。
function closeDrawer() {
  emit('update:modelValue', false);
}

// 同步 Element Plus 抽屉关闭事件，遮罩或关闭按钮操作均按取消处理。
function updateDrawerVisibility(visible: boolean) {
  if (!visible) closeDrawer();
}

// 确认高危跌倒评估并仅回传风险选择和评分字段。
function confirmAssessment() {
  emit('confirm', {
    zcddexpfMy: selectedRiskCodes(draft.value.zcddexpfMy),
    zcddexpfSco: draft.value.zcddexpfSco ?? ''
  });
  closeDrawer();
}
</script>

<template>
  <EmisDrawer
    :model-value="modelValue"
    class="fall-risk-drawer"
    title="高危跌倒评分"
    size="min(760px, 94vw)"
    :close-on-press-escape="false"
    @update:model-value="updateDrawerVisibility"
  >
    <FallBed :score="draft" @update:score="updateDraft" />

    <template #footer>
      <div class="drawer-actions">
        <ElButton size="small" @click="closeDrawer">取消</ElButton>
        <ElButton size="small" type="primary" @click="confirmAssessment">确定</ElButton>
      </div>
    </template>
  </EmisDrawer>
</template>

<style scoped>
:deep(.fall-risk-drawer .el-drawer__header) { min-height: 44px; padding: 10px 14px; margin-bottom: 0; border-bottom: 1px solid #ebeef5; }
:deep(.fall-risk-drawer .el-drawer__title) { color: #303133; font-size: 14px; font-weight: 650; }
:deep(.fall-risk-drawer .el-drawer__body) { padding: 12px 14px; }
:deep(.fall-risk-drawer .el-drawer__footer) { padding: 8px 14px; border-top: 1px solid #ebeef5; }
.drawer-actions { display: flex; justify-content: flex-end; gap: 8px; }
:deep(emis-fall-bed) { --emis-primary: #0c68d6; }
</style>
