<script setup lang="ts">
import {computed, ref} from 'vue';
import {ElButton, ElInput, ElTag} from 'element-plus';
import {CopyDocument, Delete, Plus} from '@element-plus/icons-vue';
import type {FieldIssue} from './document-schema';

const props = withDefaults(defineProps<{
  missing: FieldIssue[];
  invalid: FieldIssue[];
  emptyPlaceholders?: number;
  autosaveText?: string;
  locked?: boolean;
  canSign?: boolean;
  signing?: boolean;
  section?: 'qc' | 'phrases' | 'all';
}>(), {emptyPlaceholders: 0, autosaveText: '', locked: false, canSign: false, signing: false, section: 'all'});
const emit = defineEmits<{
  'insert-phrase': [text: string];
  'focus-field': [key: string];
  sign: [];
  void: [];
  copy: [];
  versions: [];
}>();

type Phrase = {scope: 'personal' | 'department'; title: string; text: string};
const STORAGE_KEY = 'emis-document-phrases';
const DEPARTMENT_PHRASES: Phrase[] = [
  {scope: 'department', title: '病情平稳', text: '患者神志清，精神可，生命体征平稳，未诉特殊不适。'},
  {scope: 'department', title: '继续观察', text: '继续密切观察病情变化，如有异常及时处理并记录。'},
  {scope: 'department', title: '已宣教', text: '已向患者及家属交代注意事项，患者表示理解并配合。'}
];
function loadPersonal(): Phrase[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as Array<{title?: string; text?: string}>;
    return raw.filter(item => item.text).map(item => ({scope: 'personal' as const, title: item.title || String(item.text).slice(0, 12), text: String(item.text)}));
  } catch { return []; }
}
const personal = ref<Phrase[]>(loadPersonal());
const keyword = ref('');
const newPhrase = ref('');
const phrases = computed(() => [...personal.value, ...DEPARTMENT_PHRASES]
  .filter(phrase => !keyword.value.trim() || `${phrase.title}${phrase.text}`.includes(keyword.value.trim())));
const qcCount = computed(() => props.missing.length + props.invalid.length + props.emptyPlaceholders);

function persistPersonal() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(personal.value.map(({title, text}) => ({title, text}))));
}
function addPhrase() {
  const text = newPhrase.value.trim();
  if (!text) return;
  personal.value = [{scope: 'personal', title: text.slice(0, 12), text}, ...personal.value];
  newPhrase.value = '';
  persistPersonal();
}
function removePhrase(phrase: Phrase) {
  personal.value = personal.value.filter(item => item !== phrase);
  persistPersonal();
}
</script>

<template>
  <div class="writing-assist">
    <div v-if="section === 'all'" class="inspector-heading"><strong>书写辅助</strong><span>{{ autosaveText || '自动保存草稿' }}</span></div>

    <section v-if="section !== 'phrases'" class="assist-block">
      <h3>质控清单 <ElTag v-if="qcCount" size="small" type="warning">{{ qcCount }} 项待处理</ElTag><ElTag v-else size="small" type="success">已通过</ElTag></h3>
      <button v-for="issue in missing" :key="`m-${issue.key}`" type="button" class="qc-row" @click="emit('focus-field', issue.key)">
        必填未填：{{ issue.label }}
      </button>
      <button v-for="issue in invalid" :key="`i-${issue.key}`" type="button" class="qc-row" @click="emit('focus-field', issue.key)">
        {{ issue.label }}：{{ issue.reason }}
      </button>
      <p v-if="emptyPlaceholders" class="qc-note">正文还有 {{ emptyPlaceholders }} 处空填空（____）未填写，定稿前请核对。</p>
      <p v-if="!qcCount" class="qc-note">必填字段已填齐，可以定稿签名。</p>
    </section>

    <section v-if="section !== 'qc'" class="assist-block">
      <h3>快捷短语</h3>
      <ElInput v-model="keyword" clearable placeholder="搜索短语（个人 / 科室）" />
      <div class="phrase-list">
        <div v-for="phrase in phrases" :key="`${phrase.scope}-${phrase.title}-${phrase.text}`" class="phrase-row">
          <button type="button" class="phrase-main" :disabled="locked" :title="phrase.text" @click="emit('insert-phrase', phrase.text)">
            <ElTag size="small" :type="phrase.scope === 'personal' ? 'primary' : 'info'">{{ phrase.scope === 'personal' ? '个人' : '科室' }}</ElTag>
            <span>{{ phrase.title }}</span>
          </button>
          <ElButton v-if="phrase.scope === 'personal'" text size="small" :icon="Delete" aria-label="删除短语" @click="removePhrase(phrase)" />
        </div>
        <p v-if="!phrases.length" class="qc-note">暂无匹配短语，可在下方添加个人短语。</p>
      </div>
      <div class="phrase-add">
        <ElInput v-model="newPhrase" placeholder="新增个人短语" @keyup.enter="addPhrase" />
        <ElButton :icon="Plus" @click="addPhrase">添加</ElButton>
      </div>
    </section>

    <section v-if="section === 'all'" class="assist-block assist-actions">
      <ElButton type="primary" :disabled="!canSign || locked" :loading="signing" @click="emit('sign')">定稿签名</ElButton>
      <ElButton :disabled="locked" @click="emit('void')">作废</ElButton>
      <ElButton :icon="CopyDocument" @click="emit('copy')">复制为新文书</ElButton>
      <ElButton @click="emit('versions')">版本历史</ElButton>
      <p v-if="locked" class="qc-note">文书已定稿/作废，内容锁定只读；如需修改请复制为新文书。</p>
    </section>
  </div>
</template>

<style scoped>
.writing-assist { display: grid; gap: 14px; }
.inspector-heading strong, .inspector-heading span { display: block; }
.inspector-heading span { margin-top: 4px; color: var(--emr-muted); font-size: 11px; }
.assist-block h3 { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; color: var(--emr-text); font-size: 13px; }
.qc-row { display: block; width: 100%; padding: 6px 8px; border: 0; color: var(--emr-warning); background: var(--emr-warning-bg); text-align: left; font-size: 12px; cursor: pointer; }
.qc-row + .qc-row { margin-top: 4px; }
.qc-note { margin: 6px 0 0; color: var(--emr-muted); font-size: 12px; line-height: 1.5; }
.phrase-list { display: grid; gap: 4px; margin-top: 8px; max-height: 180px; overflow: auto; }
.phrase-row { display: flex; align-items: center; gap: 4px; }
.phrase-main { display: flex; flex: 1; align-items: center; gap: 8px; min-width: 0; padding: 6px 8px; border: 1px solid var(--emr-border); background: var(--emr-surface); color: var(--emr-text); font-size: 12px; text-align: left; cursor: pointer; }
.phrase-main span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.phrase-main:disabled { opacity: .55; cursor: not-allowed; }
.phrase-add { display: flex; gap: 8px; margin-top: 8px; }
.assist-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.assist-actions .el-button + .el-button { margin-left: 0; }
</style>
