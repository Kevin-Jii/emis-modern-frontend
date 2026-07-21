<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {ArrowLeft, Check, EditPen, Printer} from '@element-plus/icons-vue';
import {ElButton, ElMessage, ElTag} from 'element-plus';
import type {AuthUser} from '@emis/shared-store';
import AssessmentForm from './AssessmentForm.vue';
import {applyDailyScores} from './daily-system-definition';
import {hasAssessmentInput, scoreText} from './assessment-data';
import type {
  AssessmentDefinition,
  AssessmentRisk,
  AssessmentScore,
  AssessmentValues
} from './assessment-types';

const props = defineProps<{
  definition: AssessmentDefinition;
  initialValues: AssessmentValues;
  user?: AuthUser | null;
  mode: 'create' | 'view' | 'edit';
  saving?: boolean;
  canSave?: boolean;
}>();

const emit = defineEmits<{
  save: [values: AssessmentValues];
  cancel: [];
  edit: [];
}>();

const draft = ref<AssessmentValues>({});
const score = ref<AssessmentScore>(null);
const risk = ref<AssessmentRisk | null>(null);

const isReadonly = computed(() => props.mode === 'view');
const userName = computed(() => String(props.user?.userName ?? ''));
const employeeName = computed(() => String(props.user?.empName ?? props.user?.userName ?? ''));

watch(
  () => [props.definition.kind, props.initialValues] as const,
  () => {
    const timestamp = localTimestamp();
    const initial = {...props.initialValues};
    if (!initial[props.definition.timestampKey]) initial[props.definition.timestampKey] = timestamp;
    if (!initial.crtDat) initial.crtDat = String(initial[props.definition.timestampKey] || timestamp);
    if (!initial.xtpgHs && employeeName.value) initial.xtpgHs = employeeName.value;
    if (!initial.cratName && userName.value) initial.cratName = userName.value;
    if (!initial.createId && userName.value) initial.createId = userName.value;
    if (!initial.dzqmNur && userName.value) initial.dzqmNur = userName.value;
    applyComputed(initial);
  },
  {immediate: true, deep: true}
);

function localTimestamp() {
  const date = new Date();
  const part = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())} ${part(date.getHours())}:${part(date.getMinutes())}:${part(date.getSeconds())}`;
}

function applyComputed(values: AssessmentValues) {
  let next = props.definition.kind === 'daily-system-assessment' ? applyDailyScores(values) : {...values};
  next = props.definition.prepareValues?.(next) ?? next;
  const calculated = hasAssessmentInput(props.definition, next)
    ? props.definition.calculateScore?.(next) ?? null
    : null;
  if (props.definition.scoreField && calculated !== null && calculated !== '') {
    next = {...next, [props.definition.scoreField]: calculated};
  }
  score.value = calculated;
  risk.value = calculated === null || calculated === ''
    ? null
    : props.definition.calculateRisk?.(calculated, next) ?? null;
  draft.value = next;
}

function updateDraft(values: AssessmentValues) {
  applyComputed(values);
}

function save() {
  const validationMessage = props.definition.validate?.(draft.value);
  if (validationMessage) {
    ElMessage.warning(validationMessage);
    return;
  }
  const timestamp = String(draft.value[props.definition.timestampKey] || draft.value.crtDat || '').trim();
  const summaryParts = [props.definition.shortTitle];
  if (score.value !== null && score.value !== '') summaryParts.push(scoreText(score.value));
  if (risk.value?.level) summaryParts.push(risk.value.level);

  emit('save', {
    ...draft.value,
    crtDat: String(draft.value.crtDat || timestamp),
    [props.definition.timestampKey]: timestamp,
    assessmentKind: props.definition.kind,
    legacyFormKey: props.definition.legacyFormKey,
    assessmentTitle: props.definition.title,
    assessmentRiskLevel: risk.value?.level || '',
    assessmentRiskMeasures: risk.value?.measures || '',
    xtpgJlhz: summaryParts.join(' · '),
    xtpgHs: String(draft.value.xtpgHs || employeeName.value),
    cratName: String(draft.value.cratName || userName.value),
    createId: String(draft.value.createId || userName.value),
    dzqmNur: String(draft.value.dzqmNur || userName.value)
  });
}

function blockedAction(message: string) {
  ElMessage.error(message);
}
</script>

<template>
  <section class="sys-assess-editor">
    <header class="sys-assess-editor__toolbar">
      <ElButton :icon="ArrowLeft" text aria-label="返回记录列表" @click="emit('cancel')">返回</ElButton>
      <span class="sys-assess-editor__divider" />
      <strong class="sys-assess-editor__name">{{ definition.title }}</strong>
      <ElTag v-if="score !== null && score !== ''" type="info" effect="plain">{{ scoreText(score) }}</ElTag>
      <ElTag v-if="risk" :type="risk.tone" effect="plain">{{ risk.level }}</ElTag>
      <div class="sys-assess-editor__actions">
        <ElButton
          v-for="action in definition.blockedActions"
          :key="action.key"
          :icon="action.key === 'print' ? Printer : EditPen"
          @click="blockedAction(action.message)"
        >
          {{ action.label }}
        </ElButton>
        <ElButton v-if="isReadonly && canSave" type="primary" :icon="EditPen" @click="emit('edit')">编辑</ElButton>
        <ElButton v-else-if="!isReadonly" type="primary" :icon="Check" :loading="saving" :disabled="!canSave" @click="save">
          保存
        </ElButton>
      </div>
    </header>

    <div v-if="risk?.measures" class="sys-assess-editor__risk">
      <span>风险措施</span>
      <strong>{{ risk.measures }}</strong>
    </div>

    <div class="sys-assess-editor__content">
      <AssessmentForm
        :definition="definition"
        :model-value="draft"
        :disabled="isReadonly"
        @update:model-value="updateDraft"
      />
    </div>
  </section>
</template>

<style scoped>
.sys-assess-editor { display: flex; min-width: 0; min-height: 0; height: 100%; flex-direction: column; background: #fff; }
.sys-assess-editor__toolbar { display: flex; align-items: center; flex: 0 0 50px; gap: 9px; padding: 0 16px; border-bottom: 1px solid #dfe5ec; background: #fff; }
.sys-assess-editor__divider { width: 1px; height: 20px; background: #dfe5ec; }
.sys-assess-editor__name { overflow: hidden; color: #263244; font-size: 14px; text-overflow: ellipsis; white-space: nowrap; }
.sys-assess-editor__actions { display: flex; align-items: center; margin-left: auto; gap: 8px; }
.sys-assess-editor__risk { display: flex; align-items: flex-start; flex: 0 0 auto; gap: 12px; padding: 9px 16px; border-bottom: 1px solid #ead7b7; background: #fff8ed; color: #693c05; font-size: 12px; line-height: 1.55; }
.sys-assess-editor__risk span { flex: 0 0 auto; color: #8a5a16; font-weight: 600; }
.sys-assess-editor__content { min-height: 0; flex: 1 1 auto; overflow: auto; }

@media (max-width: 760px) {
  .sys-assess-editor__toolbar { min-height: 50px; height: auto; flex: 0 0 auto; flex-wrap: wrap; padding-top: 7px; padding-bottom: 7px; }
  .sys-assess-editor__name { max-width: calc(100% - 130px); }
  .sys-assess-editor__actions { width: 100%; justify-content: flex-end; }
}
</style>
