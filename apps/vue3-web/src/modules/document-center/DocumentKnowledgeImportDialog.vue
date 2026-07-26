<script lang="ts">
export interface DocumentKnowledgeItem {
  id: string | number;
  optionId: string | number;
  value: string;
  title: string;
  detail: string;
  content: string;
}

export type DocumentKnowledgeKind = 'surgery' | 'disease';

export interface DocumentKnowledgeSearchPayload {
  kind: DocumentKnowledgeKind;
  query: string;
}
</script>

<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, ref, watch} from 'vue';
import {Search} from '@element-plus/icons-vue';
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElCheckboxGroup,
  ElDialog,
  ElEmpty,
  ElInput,
  ElSkeleton
} from 'element-plus';

type KnowledgeItemId = DocumentKnowledgeItem['id'];

const props = withDefaults(defineProps<{
  modelValue: boolean;
  surgeryItems: readonly DocumentKnowledgeItem[];
  diseaseItems: readonly DocumentKnowledgeItem[];
  surgeryLoading?: boolean;
  diseaseLoading?: boolean;
  surgeryError?: string;
  diseaseError?: string;
}>(), {
  surgeryLoading: false,
  diseaseLoading: false,
  surgeryError: '',
  diseaseError: ''
});

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  insert: [contents: string[]];
  search: [payload: DocumentKnowledgeSearchPayload];
  'cancel-search': [kind: DocumentKnowledgeKind];
}>();

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
});
const surgeryQuery = ref('');
const diseaseQuery = ref('');
const selectedSurgeryIds = ref<KnowledgeItemId[]>([]);
const selectedDiseaseIds = ref<KnowledgeItemId[]>([]);
const itemCache = ref(new Map<string, DocumentKnowledgeItem>());
let suspendSearch = false;
let surgerySearchTimer: number | undefined;
let diseaseSearchTimer: number | undefined;

function itemCacheKey(kind: DocumentKnowledgeKind, id: KnowledgeItemId) {
  return `${kind}:${String(id)}`;
}

function cacheVisibleItems(reset = false) {
  const next = reset ? new Map<string, DocumentKnowledgeItem>() : new Map(itemCache.value);
  props.surgeryItems.forEach(item => next.set(itemCacheKey('surgery', item.id), item));
  props.diseaseItems.forEach(item => next.set(itemCacheKey('disease', item.id), item));
  itemCache.value = next;
}

function filterVisibleItems(items: readonly DocumentKnowledgeItem[], query: string) {
  const keyword = query.trim().toLocaleLowerCase();
  if (!keyword) return [];
  return items.filter(item => `${item.title}\n${item.detail}`.toLocaleLowerCase().includes(keyword));
}

const filteredSurgeryItems = computed(() => filterVisibleItems(props.surgeryItems, surgeryQuery.value));
const filteredDiseaseItems = computed(() => filterVisibleItems(props.diseaseItems, diseaseQuery.value));

const selectedContents = computed(() => {
  return [
    ...selectedSurgeryIds.value.map(id => itemCache.value.get(itemCacheKey('surgery', id))),
    ...selectedDiseaseIds.value.map(id => itemCache.value.get(itemCacheKey('disease', id)))
  ].flatMap(item => item?.content ? [item.content] : []);
});

const selectedCount = computed(() => selectedContents.value.length);

function resetDraft() {
  surgeryQuery.value = '';
  diseaseQuery.value = '';
  selectedSurgeryIds.value = [];
  selectedDiseaseIds.value = [];
  cacheVisibleItems(true);
}

function clearSearchTimer(kind: DocumentKnowledgeKind) {
  const timer = kind === 'surgery' ? surgerySearchTimer : diseaseSearchTimer;
  if (timer !== undefined) window.clearTimeout(timer);
  if (kind === 'surgery') surgerySearchTimer = undefined;
  else diseaseSearchTimer = undefined;
}

function scheduleSearch(kind: DocumentKnowledgeKind, query: string) {
  if (suspendSearch || !visible.value) return;
  clearSearchTimer(kind);
  emit('cancel-search', kind);
  const keyword = query.trim();
  if (!keyword) {
    emit('search', {kind, query: ''});
    return;
  }
  const timer = window.setTimeout(() => {
    emit('search', {kind, query: keyword});
    if (kind === 'surgery') surgerySearchTimer = undefined;
    else diseaseSearchTimer = undefined;
  }, 350);
  if (kind === 'surgery') surgerySearchTimer = timer;
  else diseaseSearchTimer = timer;
}

function closeDialog() {
  visible.value = false;
}

function insertSelectedContents() {
  if (!selectedCount.value) return;
  emit('insert', [...selectedContents.value]);
  closeDialog();
}

watch(() => props.modelValue, value => {
  clearSearchTimer('surgery');
  clearSearchTimer('disease');
  if (!value) return;
  suspendSearch = true;
  resetDraft();
  void nextTick(() => { suspendSearch = false; });
});
watch(() => props.surgeryItems, () => cacheVisibleItems());
watch(() => props.diseaseItems, () => cacheVisibleItems());
watch(surgeryQuery, value => scheduleSearch('surgery', value));
watch(diseaseQuery, value => scheduleSearch('disease', value));
onBeforeUnmount(() => {
  clearSearchTimer('surgery');
  clearSearchTimer('disease');
});
</script>

<template>
  <ElDialog
    v-model="visible"
    title="导入知识库内容"
    width="min(900px, calc(100vw - 32px))"
    append-to-body
    destroy-on-close
    align-center
  >
    <div class="document-knowledge-dialog" :aria-busy="surgeryLoading || diseaseLoading">
      <div class="knowledge-columns">
        <section class="knowledge-section" aria-labelledby="surgery-knowledge-heading">
          <div class="knowledge-heading">
            <h3 id="surgery-knowledge-heading">手术字典</h3>
            <span>{{ filteredSurgeryItems.length }} 条</span>
          </div>
          <ElInput
            v-model="surgeryQuery"
            :prefix-icon="Search"
            clearable
            placeholder="搜索手术名称或详情"
            aria-label="搜索手术字典"
          />
          <ElAlert v-if="surgeryError" :title="surgeryError" type="warning" :closable="false" show-icon />
          <div class="knowledge-results">
            <ElSkeleton v-if="surgeryLoading" animated :rows="5" />
            <ElEmpty
              v-else-if="!filteredSurgeryItems.length"
              :image-size="48"
              :description="surgeryQuery.trim() ? '没有匹配的手术内容' : '请输入关键词搜索手术字典'"
            />
            <ElCheckboxGroup
              v-else
              v-model="selectedSurgeryIds"
              class="knowledge-options"
              aria-label="手术字典搜索结果"
            >
              <ElCheckbox
                v-for="item in filteredSurgeryItems"
                :key="`surgery-${String(item.id)}`"
                :value="item.id"
                class="knowledge-option"
              >
                <span class="knowledge-option-copy">
                  <strong>{{ item.title }}</strong>
                  <small v-if="item.detail">{{ item.detail }}</small>
                </span>
              </ElCheckbox>
            </ElCheckboxGroup>
          </div>
        </section>

        <section class="knowledge-section knowledge-section-disease" aria-labelledby="disease-knowledge-heading">
          <div class="knowledge-heading">
            <h3 id="disease-knowledge-heading">疾病字典</h3>
            <span>{{ filteredDiseaseItems.length }} 条</span>
          </div>
          <ElInput
            v-model="diseaseQuery"
            :prefix-icon="Search"
            clearable
            placeholder="搜索疾病名称或详情"
            aria-label="搜索疾病字典"
          />
          <ElAlert v-if="diseaseError" :title="diseaseError" type="warning" :closable="false" show-icon />
          <div class="knowledge-results">
            <ElSkeleton v-if="diseaseLoading" animated :rows="5" />
            <ElEmpty
              v-else-if="!filteredDiseaseItems.length"
              :image-size="48"
              :description="diseaseQuery.trim() ? '没有匹配的疾病内容' : '请输入关键词搜索疾病字典'"
            />
            <ElCheckboxGroup
              v-else
              v-model="selectedDiseaseIds"
              class="knowledge-options"
              aria-label="疾病字典搜索结果"
            >
              <ElCheckbox
                v-for="item in filteredDiseaseItems"
                :key="`disease-${String(item.id)}`"
                :value="item.id"
                class="knowledge-option"
              >
                <span class="knowledge-option-copy">
                  <strong>{{ item.title }}</strong>
                  <small v-if="item.detail">{{ item.detail }}</small>
                </span>
              </ElCheckbox>
            </ElCheckboxGroup>
          </div>
        </section>
      </div>
    </div>

    <template #footer>
      <div class="document-knowledge-actions">
        <span aria-live="polite">已选择 {{ selectedCount }} 项</span>
        <div>
          <ElButton @click="closeDialog">取消</ElButton>
          <ElButton type="primary" :disabled="!selectedCount || surgeryLoading || diseaseLoading" @click="insertSelectedContents">
            插入所选内容
          </ElButton>
        </div>
      </div>
    </template>
  </ElDialog>
</template>

<style scoped>
.document-knowledge-dialog { display: grid; gap: 12px; }
.knowledge-columns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0; }
.knowledge-section { min-width: 0; padding-right: 16px; }
.knowledge-section-disease { padding-right: 0; padding-left: 16px; border-left: 1px solid #dfe5ea; }
.knowledge-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 8px; }
.knowledge-heading h3 { margin: 0; color: #253744; font-size: 14px; font-weight: 650; }
.knowledge-heading span { color: #768691; font-size: 12px; }
.knowledge-results { min-height: 260px; max-height: min(48vh, 440px); margin-top: 8px; overflow: auto; border-top: 1px solid #e3e8eb; border-bottom: 1px solid #e3e8eb; }
.knowledge-results :deep(.el-skeleton) { padding: 12px 4px; }
.knowledge-results :deep(.el-empty) { min-height: 250px; padding: 16px 0; }
.knowledge-options { display: grid; }
.knowledge-option { width: 100%; min-height: 58px; height: auto; margin-right: 0; padding: 9px 4px; border-bottom: 1px solid #edf0f2; align-items: flex-start; }
.knowledge-option:last-child { border-bottom: 0; }
.knowledge-option :deep(.el-checkbox__input) { margin-top: 3px; }
.knowledge-option :deep(.el-checkbox__label) { min-width: 0; flex: 1; padding-left: 8px; white-space: normal; }
.knowledge-option-copy { display: grid; min-width: 0; gap: 3px; }
.knowledge-option-copy strong { overflow-wrap: anywhere; color: #2f414e; font-size: 13px; font-weight: 600; }
.knowledge-option-copy small { display: -webkit-box; overflow: hidden; color: #6f7f89; font-size: 12px; line-height: 1.45; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.document-knowledge-actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.document-knowledge-actions > span { color: #687983; font-size: 12px; }
.document-knowledge-actions > div { display: flex; gap: 8px; }
.document-knowledge-actions :deep(.el-button + .el-button) { margin-left: 0; }

@media (max-width: 680px) {
  .knowledge-columns { grid-template-columns: 1fr; }
  .knowledge-section { padding-right: 0; }
  .knowledge-section-disease { margin-top: 14px; padding-top: 14px; padding-left: 0; border-top: 1px solid #dfe5ea; border-left: 0; }
  .knowledge-results { min-height: 180px; max-height: 28vh; }
  .knowledge-results :deep(.el-empty) { min-height: 170px; }
  .document-knowledge-actions { align-items: flex-end; }
}
</style>
