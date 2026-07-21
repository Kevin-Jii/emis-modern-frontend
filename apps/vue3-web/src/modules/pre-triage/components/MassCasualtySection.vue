<script setup lang="ts">
import {ref} from 'vue';
import {ElButton, ElFormItem, ElTag} from 'element-plus';
import MassCasualtySelectDialog from '../dialog/MassCasualtySelectDialog.vue';
import type {PreTriageApiContext, PreTriageRegistrationInput} from '../pre-triage-api';

defineProps<{context: PreTriageApiContext}>();
const form = defineModel<PreTriageRegistrationInput>({required: true});
const dialogOpen = ref(false);

// 回写护士选中的真实群伤事件 ID，空字符串表示解除当前关联。
function confirmMassCasualty(value: string) {
  form.value.qsid = value;
}
</script>

<template>
  <section class="form-section mass-casualty-section">
    <h3>群伤</h3>
    <ElFormItem label="群伤事件">
      <div class="inline-action">
        <ElButton type="primary" plain @click="dialogOpen = true">选择群伤事件</ElButton>
        <ElTag v-if="form.qsid" closable @close="confirmMassCasualty('')">事件 #{{ form.qsid }}</ElTag>
      </div>
    </ElFormItem>
    <MassCasualtySelectDialog v-model="dialogOpen" :context="context" :selected-id="form.qsid" @confirm="confirmMassCasualty" />
  </section>
</template>

<style scoped>
.form-section { margin-top: 7px; padding-top: 8px; border-top: 1px dashed #dfe5ec; }
h3 { margin: 0 0 7px; color: #405167; font-size: 12px; line-height: 18px; }
.inline-action { display: flex; min-width: 0; align-items: center; gap: 8px; }
.inline-action :deep(.el-button) { width: 150px; margin-left: 0; }
</style>
