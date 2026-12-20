<script setup lang="ts">
import {computed} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {ElMessage} from 'element-plus';
import {nursingSheetNavigation} from '../nursing-sheet-navigation';

const route = useRoute();
const router = useRouter();

const emgSeq = computed(() => String(route.query.emgSeq || '').trim());
const patientName = computed(() => String(route.query.patientName || route.query.cstNam || '').trim());
const visitCard = computed(() => String(route.query.vstCad || '').trim());

/** 在当前患者上下文内切换护理单，并保留来源页面携带的其他查询参数。 */
function openNursingSheet(path: string) {
  if (!emgSeq.value) {
    ElMessage.warning('缺少患者就诊序号，请从护士工作站选择患者');
    return;
  }
  if (route.path === path) return;
  void router.push({path, query: {...route.query, emgSeq: emgSeq.value}});
}
</script>

<template>
  <section v-if="emgSeq" class="nursing-context-menu" aria-label="当前患者护理单">
    <div class="nursing-context-menu__patient">
      <span>当前患者</span>
      <strong>{{ patientName || `就诊序号 ${emgSeq}` }}</strong>
      <small v-if="patientName">{{ visitCard || emgSeq }}</small>
    </div>
    <nav class="nursing-context-menu__items" aria-label="护理单切换">
      <button
        v-for="item in nursingSheetNavigation"
        :key="item.key"
        type="button"
        class="nursing-context-menu__item"
        :class="{'is-active': route.path === item.path}"
        @click="openNursingSheet(item.path)"
      >
        {{ item.title }}
      </button>
    </nav>
  </section>
</template>

<style scoped>
.nursing-context-menu {
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(150px, 220px) minmax(0, 1fr);
  align-items: stretch;
  border-bottom: 1px solid #dbe4e8;
  background: #fff;
}
.nursing-context-menu__patient {
  display: grid;
  min-width: 0;
  align-content: center;
  gap: 2px;
  padding: 7px 16px;
  border-right: 1px solid #e5ebee;
}
.nursing-context-menu__patient span { color: #6c7d85; font-size: 10px; }
.nursing-context-menu__patient strong,
.nursing-context-menu__patient small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nursing-context-menu__patient strong { color: #244650; font-size: 13px; }
.nursing-context-menu__patient small { color: #77878e; font-size: 10px; }
.nursing-context-menu__items {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
}
.nursing-context-menu__item {
  min-height: 30px;
  padding: 0 10px;
  border: 1px solid #d5e1e8;
  border-radius: 999px;
  color: #35515c;
  background: #f7fafb;
  font-size: 12px;
  cursor: pointer;
}
.nursing-context-menu__item.is-active {
  border-color: #0b67b2;
  color: #0b67b2;
  background: #eaf3fc;
  font-weight: 650;
}

@media (max-width: 900px) {
  .nursing-context-menu { grid-template-columns: 1fr; }
  .nursing-context-menu__patient { border-right: 0; border-bottom: 1px solid #e5ebee; }
}
</style>
