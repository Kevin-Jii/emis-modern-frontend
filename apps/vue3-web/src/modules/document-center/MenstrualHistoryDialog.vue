<script lang="ts">
export interface MenstrualHistoryInsertPayload {
  top: string;
  right: string;
  bottom: string;
  left: string;
}
</script>

<script setup lang="ts">
import {computed, reactive, watch} from 'vue';
import {ElButton, ElDialog, ElForm, ElFormItem, ElInput} from 'element-plus';

const props = defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  insert: [payload: MenstrualHistoryInsertPayload];
}>();

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
});

const form = reactive<MenstrualHistoryInsertPayload>({
  top: '',
  right: '',
  bottom: '',
  left: ''
});

const normalizedPayload = computed<MenstrualHistoryInsertPayload>(() => ({
  top: form.top.trim(),
  right: form.right.trim(),
  bottom: form.bottom.trim(),
  left: form.left.trim()
}));

const canInsert = computed(() => Object.values(normalizedPayload.value).some(Boolean));
const previewDescription = computed(() => [
  `初潮年龄：${normalizedPayload.value.top || '未填写'}`,
  `经期天数：${normalizedPayload.value.left || '未填写'}`,
  `月经周期天数：${normalizedPayload.value.right || '未填写'}`,
  `末次月经或绝经信息：${normalizedPayload.value.bottom || '未填写'}`
].join('，'));

function resetForm() {
  form.top = '';
  form.right = '';
  form.bottom = '';
  form.left = '';
}

function fillCurrentDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  form.bottom = `${year}-${month}-${day}`;
}

function closeDialog() {
  visible.value = false;
}

function insertMenstrualHistory() {
  if (!canInsert.value) return;
  emit('insert', {...normalizedPayload.value});
  closeDialog();
}

watch(() => props.modelValue, value => {
  if (value) resetForm();
}, {immediate: true});
</script>

<template>
  <ElDialog
    v-model="visible"
    title="插入月经史"
    width="min(680px, calc(100vw - 32px))"
    append-to-body
    destroy-on-close
    align-center
  >
    <div class="menstrual-history-dialog">
      <ElForm class="menstrual-history-form" label-position="top">
        <div class="menstrual-history-layout">
          <ElFormItem class="menstrual-history-field is-top" label="初潮年龄（上）">
            <ElInput v-model="form.top" maxlength="64" placeholder="例如：13岁" aria-label="初潮年龄" />
          </ElFormItem>

          <ElFormItem class="menstrual-history-field is-left" label="经期天数（左）">
            <ElInput v-model="form.left" maxlength="64" placeholder="例如：5天" aria-label="经期天数" />
          </ElFormItem>

          <div
            class="menstrual-history-preview"
            role="img"
            :aria-label="previewDescription"
          >
            <div class="menstrual-history-cross" aria-hidden="true">
              <span class="menstrual-history-value is-top" :title="normalizedPayload.top">
                <small>初潮</small>
                <strong>{{ normalizedPayload.top || '—' }}</strong>
              </span>
              <span class="menstrual-history-value is-left" :title="normalizedPayload.left">
                <small>经期</small>
                <strong>{{ normalizedPayload.left || '—' }}</strong>
              </span>
              <span class="menstrual-history-value is-right" :title="normalizedPayload.right">
                <small>周期</small>
                <strong>{{ normalizedPayload.right || '—' }}</strong>
              </span>
              <span class="menstrual-history-value is-bottom" :title="normalizedPayload.bottom">
                <small>末次月经 / 绝经</small>
                <strong>{{ normalizedPayload.bottom || '—' }}</strong>
              </span>
              <i class="menstrual-history-line is-forward" />
              <i class="menstrual-history-line is-backward" />
            </div>
          </div>

          <ElFormItem class="menstrual-history-field is-right" label="月经周期天数（右）">
            <ElInput v-model="form.right" maxlength="64" placeholder="例如：28天" aria-label="月经周期天数" />
          </ElFormItem>

          <ElFormItem class="menstrual-history-field is-bottom" label="末次月经 / 绝经信息（下）">
            <ElInput v-model="form.bottom" maxlength="64" placeholder="填写日期或绝经信息" aria-label="末次月经或绝经信息">
              <template #append>
                <ElButton @click="fillCurrentDate">当前日期</ElButton>
              </template>
            </ElInput>
          </ElFormItem>
        </div>
      </ElForm>
    </div>

    <template #footer>
      <div class="menstrual-history-actions">
        <ElButton @click="closeDialog">取消</ElButton>
        <ElButton type="primary" :disabled="!canInsert" @click="insertMenstrualHistory">插入月经史</ElButton>
      </div>
    </template>
  </ElDialog>
</template>

<style scoped>
.menstrual-history-dialog { min-width: 0; }
.menstrual-history-form :deep(.el-form-item) { margin-bottom: 0; }
.menstrual-history-form :deep(.el-form-item__label) { padding-bottom: 5px; color: #43515a; font-size: 13px; line-height: 20px; }
.menstrual-history-layout {
  display: grid;
  grid-template-areas:
    ". top ."
    "left preview right"
    "bottom bottom bottom";
  grid-template-columns: minmax(150px, 1fr) 190px minmax(150px, 1fr);
  gap: 12px 16px;
  align-items: center;
}
.menstrual-history-field { min-width: 0; }
.menstrual-history-field.is-top { grid-area: top; }
.menstrual-history-field.is-left { grid-area: left; }
.menstrual-history-field.is-right { grid-area: right; }
.menstrual-history-field.is-bottom { grid-area: bottom; }
.menstrual-history-preview {
  grid-area: preview;
  display: grid;
  width: 190px;
  height: 154px;
  place-items: center;
  border: 1px solid #d9e1e6;
  border-radius: 6px;
  background: #f8fafb;
}
.menstrual-history-cross { position: relative; width: 164px; height: 128px; color: #26343d; }
.menstrual-history-line { position: absolute; top: 63px; left: 15px; display: block; width: 134px; height: 1px; background: #82929b; transform-origin: center; }
.menstrual-history-line.is-forward { transform: rotate(24deg); }
.menstrual-history-line.is-backward { transform: rotate(-24deg); }
.menstrual-history-value {
  position: absolute;
  z-index: 1;
  display: grid;
  max-width: 106px;
  gap: 1px;
  padding: 1px 5px;
  background: #f8fafb;
  text-align: center;
}
.menstrual-history-value small { color: #73838d; font-size: 10px; line-height: 13px; }
.menstrual-history-value strong {
  display: block;
  overflow: hidden;
  color: #17252d;
  font-size: 12px;
  font-weight: 650;
  line-height: 17px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.menstrual-history-value.is-top { top: 0; left: 50%; transform: translateX(-50%); }
.menstrual-history-value.is-left { top: 50%; left: 0; transform: translateY(-50%); }
.menstrual-history-value.is-right { top: 50%; right: 0; transform: translateY(-50%); }
.menstrual-history-value.is-bottom { bottom: 0; left: 50%; max-width: 146px; transform: translateX(-50%); }
.menstrual-history-actions { display: flex; justify-content: flex-end; gap: 8px; }
.menstrual-history-actions :deep(.el-button + .el-button) { margin-left: 0; }

@media (max-width: 640px) {
  .menstrual-history-layout {
    grid-template-areas:
      "top"
      "left"
      "preview"
      "right"
      "bottom";
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }
  .menstrual-history-preview { justify-self: center; }
}
</style>
