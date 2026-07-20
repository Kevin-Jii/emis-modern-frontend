<script setup lang="ts">
import {computed} from 'vue';
import {ElAlert, ElTag} from 'element-plus';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string};
const props = defineProps<Props>();
const queryString = computed(() => window.location.search);
const hasPatientContext = computed(() => Boolean(new URLSearchParams(window.location.search).get('emgSeq')));

const nursingAreas = [
  {title: '入院护理评估', description: '查看入院评估单返回内容，按患者就诊序号进入。', path: '/menu-manage-nursing/nursing-sheet-assessment/index-In.vue'},
  {title: '病情护理记录', description: '查询患者生命体征、护理观察和护理措施记录。', path: '/menu-manage-nursing/nursing-sheet-condition/condition-record-sheet/index-Basic.vue'},
  {title: '系统评估', description: '查询系统评估记录和护士签名信息。', path: '/menu-manage-nursing/nursing-sys-assessment/index.vue'},
  {title: '交接单与告知书', description: '按表单类型查询患者交接单、告知书记录。', path: '/menu-manage-nursing/nursing-sheet-handover/handover-hospital-patients/index.vue'},
  {title: '毒麻药品登记', description: '按日期、患者和药品名称查询登记记录。', path: '/menu-manage-nursing/nursing-drug-registration/index.vue'}
];

function areaHref(path: string) { return `${path}${queryString.value}`; }
</script>

<template>
  <section class="nursing-management-page">
    <div class="nursing-management-meta">
      <ElTag type="info" effect="plain">项目 {{ props.projectId || '未配置' }}</ElTag>
    </div>
    <ElAlert v-if="!hasPatientContext" class="nursing-management-context" type="warning" :closable="false" title="当前未选择患者。请从患者详情进入护理管理，页面才会携带 emgSeq 并请求真实护理接口。" />
    <section class="nursing-management-list" aria-label="护理管理业务分区">
      <a v-for="area in nursingAreas" :key="area.path" class="nursing-management-item" :href="areaHref(area.path)">
        <span class="nursing-management-item-mark" aria-hidden="true"></span>
        <span><strong>{{ area.title }}</strong><small>{{ area.description }}</small></span>
        <span class="nursing-management-item-arrow" aria-hidden="true">→</span>
      </a>
    </section>
    <p class="nursing-management-note">页面请求旧版 `/emis` 护理接口；后端未接入时会显示实际 HTTP 错误，不使用本地或 mock 数据。</p>
  </section>
</template>

<style scoped>
.nursing-management-page { min-height: 100%; padding: 24px 28px; background: #f4f7f9; color: #172b36; }
.nursing-management-meta { display: flex; justify-content: flex-end; min-height: 28px; }
.nursing-management-context { margin-top: 18px; }
.nursing-management-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 10px; margin-top: 20px; }
.nursing-management-item { display: flex; align-items: center; gap: 13px; min-height: 82px; padding: 15px 17px; border: 1px solid #d5e0e5; border-radius: 8px; background: #fff; color: inherit; text-decoration: none; transition: border-color 180ms ease, background-color 180ms ease; }
.nursing-management-item:hover { border-color: #0f7c7a; background: #f8ffff; }
.nursing-management-item:focus-visible { outline: 3px solid #f29f3d; outline-offset: 2px; }
.nursing-management-item-mark { width: 8px; height: 40px; flex: 0 0 8px; border-radius: 4px; background: #0f7c7a; }
.nursing-management-item strong, .nursing-management-item small { display: block; }
.nursing-management-item strong { font-size: 14px; }
.nursing-management-item small { margin-top: 5px; color: #5b707a; font-size: 12px; line-height: 1.45; }
.nursing-management-item-arrow { margin-left: auto; color: #0f7c7a; font-size: 20px; }
.nursing-management-note { margin: 22px 0 0; color: #657983; font-size: 12px; line-height: 1.5; }
@media (max-width: 700px) { .nursing-management-page { padding: 18px 16px; } }
@media (prefers-reduced-motion: reduce) { .nursing-management-item { transition: none; } }
</style>
