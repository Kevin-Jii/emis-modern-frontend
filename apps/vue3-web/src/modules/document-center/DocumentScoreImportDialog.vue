<script lang="ts">
export interface DocumentScoreImportRecord {
  id: string | number;
  title: string;
  score: string | number;
  date: string;
  detail: string;
  contentHtml: string;
}

export interface DocumentNrsFaceInsertPayload {
  score: number;
  label: string;
  src: string;
  alt: string;
  width: number;
  height: number;
}
</script>

<script setup lang="ts">
import {computed, onBeforeUnmount, ref, watch} from 'vue';
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElCheckboxGroup,
  ElDialog,
  ElEmpty,
  ElSkeleton,
  ElTabPane,
  ElTabs
} from 'element-plus';
import nrsFaceSpriteUrl from '../../../../../packages/ui-wc/src/assets/nrs/img-NRS-bg.png';

type ScoreRecordId = DocumentScoreImportRecord['id'];
type ImportTab = 'records' | 'face';

const NRS_SPRITE_WIDTH = 626;
const NRS_FACE_WIDTH = 58;
const NRS_FACE_HEIGHT = 60;
const NRS_FACE_OFFSETS = [0, 58, 114, 170, 226, 284, 340, 398, 456, 512, 568] as const;
const NRS_PAIN_LABELS = [
  '无痛',
  '轻度疼痛',
  '轻度疼痛',
  '轻度疼痛',
  '中度疼痛',
  '中度疼痛',
  '中度疼痛',
  '重度疼痛',
  '重度疼痛',
  '重度疼痛',
  '剧痛'
] as const;

const props = withDefaults(defineProps<{
  modelValue: boolean;
  records: readonly DocumentScoreImportRecord[];
  loading?: boolean;
  error?: string;
}>(), {
  loading: false,
  error: ''
});

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  'insert-records': [contents: string[]];
  'insert-face': [payload: DocumentNrsFaceInsertPayload];
}>();

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => {
    if (!value) cancelFaceCrop();
    emit('update:modelValue', value);
  }
});
const activeTab = ref<ImportTab>('records');
const selectedRecordIds = ref<ScoreRecordId[]>([]);
const selectedFaceScore = ref(0);
const faceError = ref('');
const isCroppingFace = ref(false);
let faceSpritePromise: Promise<HTMLImageElement> | undefined;
let faceCropSequence = 0;

const selectedRecords = computed(() => {
  const selectedIds = new Set(selectedRecordIds.value);
  return props.records.filter(record => selectedIds.has(record.id));
});
const selectedRecordCount = computed(() => selectedRecords.value.length);
const selectedFaceLabel = computed(() => NRS_PAIN_LABELS[selectedFaceScore.value] || `${selectedFaceScore.value}分`);

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function multilineHtml(value: string) {
  return escapeHtml(value).replaceAll('\n', '<br>');
}

function scoreText(value: string | number) {
  const text = String(value).trim();
  if (!text) return '--';
  return /^-?\d+(?:\.\d+)?$/.test(text) ? `${text}分` : text;
}

function fallbackRecordHtml(record: DocumentScoreImportRecord) {
  const dateHtml = record.date.trim() ? `<span>评估时间：${escapeHtml(record.date)}</span>` : '';
  const detailHtml = record.detail.trim() ? `<p>${multilineHtml(record.detail)}</p>` : '';
  return `<section class="document-score-record" data-score-record-id="${escapeHtml(record.id)}"><p><strong>${escapeHtml(record.title)}</strong> <span>${escapeHtml(scoreText(record.score))}</span></p>${dateHtml}${detailHtml}</section>`;
}

function recordHtml(record: DocumentScoreImportRecord) {
  return record.contentHtml.trim() || fallbackRecordHtml(record);
}

function resetDraft() {
  cancelFaceCrop();
  activeTab.value = 'records';
  selectedRecordIds.value = [];
  selectedFaceScore.value = 0;
  faceError.value = '';
}

function cancelFaceCrop() {
  faceCropSequence += 1;
  isCroppingFace.value = false;
}

function closeDialog() {
  visible.value = false;
}

function insertSelectedRecords() {
  if (!selectedRecordCount.value) return;
  emit('insert-records', selectedRecords.value.map(recordHtml));
  closeDialog();
}

function facePreviewStyle(score: number) {
  return {
    backgroundImage: `url("${nrsFaceSpriteUrl}")`,
    backgroundPosition: `-${NRS_FACE_OFFSETS[score] ?? score * NRS_FACE_WIDTH}px 0`,
    backgroundSize: `${NRS_SPRITE_WIDTH}px 120px`
  };
}

function selectFace(score: number) {
  selectedFaceScore.value = score;
  faceError.value = '';
}

function loadFaceSprite() {
  if (faceSpritePromise) return faceSpritePromise;
  faceSpritePromise = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('NRS 脸谱图片加载失败'));
    image.src = nrsFaceSpriteUrl;
    if (image.complete && image.naturalWidth) resolve(image);
  }).catch(error => {
    faceSpritePromise = undefined;
    throw error;
  });
  return faceSpritePromise;
}

async function cropFaceToPng(score: number) {
  const image = await loadFaceSprite();
  const sourceX = NRS_FACE_OFFSETS[score];
  if (sourceX === undefined || image.naturalWidth < sourceX + NRS_FACE_WIDTH || image.naturalHeight < NRS_FACE_HEIGHT) {
    throw new Error('NRS 脸谱图片尺寸不正确');
  }
  const canvas = document.createElement('canvas');
  canvas.width = NRS_FACE_WIDTH;
  canvas.height = NRS_FACE_HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('当前浏览器无法裁切 NRS 脸谱');
  context.drawImage(
    image,
    sourceX,
    0,
    NRS_FACE_WIDTH,
    NRS_FACE_HEIGHT,
    0,
    0,
    NRS_FACE_WIDTH,
    NRS_FACE_HEIGHT
  );
  return canvas.toDataURL('image/png');
}

async function insertSelectedFace() {
  if (isCroppingFace.value) return;
  faceError.value = '';
  isCroppingFace.value = true;
  const sequence = ++faceCropSequence;
  try {
    const score = selectedFaceScore.value;
    const label = selectedFaceLabel.value;
    const src = await cropFaceToPng(score);
    if (sequence !== faceCropSequence || !visible.value) return;
    emit('insert-face', {
      score,
      label,
      src,
      alt: `NRS 疼痛脸谱 ${score}分，${label}`,
      width: NRS_FACE_WIDTH,
      height: NRS_FACE_HEIGHT
    });
    closeDialog();
  } catch (error) {
    if (sequence !== faceCropSequence || !visible.value) return;
    faceError.value = error instanceof Error ? error.message : 'NRS 脸谱裁切失败';
  } finally {
    if (sequence === faceCropSequence) isCroppingFace.value = false;
  }
}

watch(() => props.modelValue, value => {
  if (value) resetDraft();
  else cancelFaceCrop();
}, {immediate: true});

watch(() => props.records, records => {
  const availableIds = new Set(records.map(record => record.id));
  selectedRecordIds.value = selectedRecordIds.value.filter(id => availableIds.has(id));
});
onBeforeUnmount(cancelFaceCrop);
</script>

<template>
  <ElDialog
    v-model="visible"
    title="导入评分"
    width="min(820px, calc(100vw - 32px))"
    append-to-body
    destroy-on-close
    align-center
  >
    <ElTabs v-model="activeTab" class="document-score-tabs">
      <ElTabPane name="records" label="评分记录">
        <div class="score-record-panel" :aria-busy="props.loading">
          <ElAlert v-if="props.error" :title="props.error" type="error" :closable="false" show-icon />
          <div class="score-record-results">
            <ElSkeleton v-if="props.loading" animated :rows="5" />
            <ElEmpty v-else-if="!props.records.length" :image-size="56" description="暂无可导入的评分记录" />
            <ElCheckboxGroup v-else v-model="selectedRecordIds" class="score-record-options" aria-label="评分记录">
              <ElCheckbox
                v-for="record in props.records"
                :key="String(record.id)"
                :value="record.id"
                class="score-record-option"
              >
                <span class="score-record-copy">
                  <span class="score-record-heading">
                    <strong>{{ record.title }}</strong>
                    <b>{{ scoreText(record.score) }}</b>
                  </span>
                  <small v-if="record.date">{{ record.date }}</small>
                  <span v-if="record.detail" class="score-record-detail">{{ record.detail }}</span>
                </span>
              </ElCheckbox>
            </ElCheckboxGroup>
          </div>
        </div>
      </ElTabPane>

      <ElTabPane name="face" label="NRS 脸谱">
        <div class="nrs-face-panel">
          <ElAlert v-if="faceError" :title="faceError" type="error" :closable="false" show-icon />
          <div class="nrs-face-options" role="radiogroup" aria-label="NRS 疼痛脸谱评分">
            <button
              v-for="score in 11"
              :key="score - 1"
              type="button"
              role="radio"
              class="nrs-face-option"
              :class="{selected: selectedFaceScore === score - 1}"
              :aria-checked="selectedFaceScore === score - 1"
              :aria-label="`${score - 1}分，${NRS_PAIN_LABELS[score - 1]}`"
              :title="`${score - 1}分 ${NRS_PAIN_LABELS[score - 1]}`"
              @click="selectFace(score - 1)"
            >
              <span class="nrs-face-image" :style="facePreviewStyle(score - 1)" aria-hidden="true" />
              <span>{{ score - 1 }}分</span>
            </button>
          </div>
          <div class="nrs-face-selection" aria-live="polite">
            <strong>{{ selectedFaceScore }} 分</strong>
            <span>{{ selectedFaceLabel }}</span>
          </div>
        </div>
      </ElTabPane>
    </ElTabs>

    <template #footer>
      <div class="document-score-actions">
        <span v-if="activeTab === 'records'" aria-live="polite">已选择 {{ selectedRecordCount }} 条</span>
        <span v-else>NRS {{ selectedFaceScore }} 分</span>
        <div>
          <ElButton @click="closeDialog">取消</ElButton>
          <ElButton
            v-if="activeTab === 'records'"
            type="primary"
            :disabled="!selectedRecordCount || props.loading"
            @click="insertSelectedRecords"
          >
            插入所选记录
          </ElButton>
          <ElButton v-else type="primary" :loading="isCroppingFace" @click="insertSelectedFace">插入脸谱</ElButton>
        </div>
      </div>
    </template>
  </ElDialog>
</template>

<style scoped>
.document-score-tabs :deep(.el-tabs__header) { margin-bottom: 12px; }
.score-record-panel, .nrs-face-panel { display: grid; min-height: 330px; gap: 10px; }
.score-record-results { min-height: 300px; max-height: min(52vh, 480px); overflow: auto; border-top: 1px solid #e3e8eb; border-bottom: 1px solid #e3e8eb; }
.score-record-results :deep(.el-skeleton) { padding: 14px 4px; }
.score-record-results :deep(.el-empty) { min-height: 298px; }
.score-record-options { display: grid; }
.score-record-option { width: 100%; min-height: 72px; height: auto; margin-right: 0; padding: 10px 5px; border-bottom: 1px solid #edf0f2; align-items: flex-start; }
.score-record-option:last-child { border-bottom: 0; }
.score-record-option :deep(.el-checkbox__input) { margin-top: 4px; }
.score-record-option :deep(.el-checkbox__label) { min-width: 0; flex: 1; padding-left: 9px; white-space: normal; }
.score-record-copy { display: grid; min-width: 0; gap: 3px; }
.score-record-heading { display: flex; min-width: 0; align-items: baseline; justify-content: space-between; gap: 12px; }
.score-record-heading strong { overflow-wrap: anywhere; color: #2f414e; font-size: 13px; font-weight: 650; }
.score-record-heading b { flex: 0 0 auto; color: #a24622; font-size: 13px; }
.score-record-copy small { color: #7b8992; font-size: 11px; }
.score-record-detail { display: -webkit-box; overflow: hidden; color: #61727c; font-size: 12px; line-height: 1.45; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.nrs-face-panel { align-content: start; }
.nrs-face-options { display: grid; grid-template-columns: repeat(11, minmax(58px, 1fr)); gap: 4px; padding: 16px 4px 12px; overflow-x: auto; }
.nrs-face-option { display: grid; min-width: 62px; min-height: 92px; place-items: center; gap: 3px; padding: 5px 2px; border: 1px solid transparent; background: #fff; color: #51616c; cursor: pointer; font: inherit; font-size: 11px; }
.nrs-face-option:hover { border-color: #d9b66c; background: #fffaf0; }
.nrs-face-option:focus-visible { outline: 2px solid #167096; outline-offset: 1px; }
.nrs-face-option.selected { border-color: #c7862c; background: #fff7e8; color: #824f12; font-weight: 650; }
.nrs-face-image { display: block; width: 58px; height: 60px; background-repeat: no-repeat; }
.nrs-face-selection { display: flex; align-items: baseline; justify-content: center; gap: 10px; padding: 14px; border-top: 1px solid #e3e8eb; border-bottom: 1px solid #e3e8eb; }
.nrs-face-selection strong { color: #a24622; font-size: 18px; }
.nrs-face-selection span { color: #536570; font-size: 13px; }
.document-score-actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.document-score-actions > span { color: #687983; font-size: 12px; }
.document-score-actions > div { display: flex; gap: 8px; }
.document-score-actions :deep(.el-button + .el-button) { margin-left: 0; }

@media (max-width: 620px) {
  .score-record-panel, .nrs-face-panel { min-height: 270px; }
  .score-record-results { min-height: 240px; max-height: 44vh; }
  .score-record-results :deep(.el-empty) { min-height: 238px; }
  .nrs-face-options { grid-template-columns: repeat(11, 62px); }
}
</style>
