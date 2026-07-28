<script setup lang="ts">
import {useRouter} from 'vue-router';

type FirstAidCenter = {
  key: 'chest-pain' | 'stroke' | 'trauma';
  legacyType: '1' | '2' | '3';
  name: string;
  subtitle: string;
  description: string;
  image: string;
  tone: string;
};

defineProps<{projectId: string}>();

const router = useRouter();
const centers: FirstAidCenter[] = [
  {
    key: 'chest-pain',
    legacyType: '1',
    name: '胸痛中心',
    subtitle: 'CHEST PAIN CENTER',
    description: '胸痛患者救治、关键时间节点与专病质控',
    image: '/legacy/public/static/img/hert.png',
    tone: 'chest'
  },
  {
    key: 'stroke',
    legacyType: '2',
    name: '卒中中心',
    subtitle: 'STROKE CENTER',
    description: '卒中绿色通道、溶栓流程与诊疗协同',
    image: '/legacy/public/static/img/head.png',
    tone: 'stroke'
  },
  {
    key: 'trauma',
    legacyType: '3',
    name: '创伤中心',
    subtitle: 'TRAUMA CENTER',
    description: '严重创伤救治、复苏时间轴与院内协同',
    image: '/legacy/public/static/img/vulnus.png',
    tone: 'trauma'
  }
];

function enterCenter(center: FirstAidCenter) {
  window.sessionStorage.setItem('first-aid.center', center.key);
  window.sessionStorage.setItem('jiJiuType', center.legacyType);
  void router.push({
    path: `/first-aid/centers/${center.key}`,
    query: {center_type: center.legacyType}
  });
}
</script>

<template>
  <section class="center-selection-page" aria-labelledby="center-selection-title">
    <div class="center-selection-heading">
      <p>FIRST AID CENTER</p>
      <h1 id="center-selection-title">请选择急救中心</h1>
      <span>进入对应专病中心开展患者救治与业务管理</span>
    </div>

    <div class="center-selection-grid">
      <button
        v-for="center in centers"
        :key="center.key"
        type="button"
        class="center-entry"
        :class="`is-${center.tone}`"
        :aria-label="`进入${center.name}`"
        :data-center="center.key"
        @click="enterCenter(center)"
      >
        <span class="center-entry-icon" aria-hidden="true">
          <img :src="center.image" alt="" />
        </span>
        <span class="center-entry-copy">
          <small>{{ center.subtitle }}</small>
          <strong>{{ center.name }}</strong>
          <span>{{ center.description }}</span>
        </span>
        <span class="center-entry-arrow" aria-hidden="true">&#8594;</span>
      </button>
    </div>

    <footer class="center-selection-footer">
      <span>当前项目</span>
      <strong>{{ projectId }}</strong>
    </footer>
  </section>
</template>
