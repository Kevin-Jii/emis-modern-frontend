<script setup lang="ts">
import {ref} from 'vue';
import {Search} from '@element-plus/icons-vue';
import {
  ElButton,
  ElDatePicker,
  ElFormItem,
  ElInput,
  ElMessage,
  ElOption,
  ElSelect
} from 'element-plus';
import {
  lookupPreTriagePatient,
  PreTriageApiError,
  type PreTriageApiContext,
  type PreTriageRegistrationInput
} from '../pre-triage-api';
import {hydratePreTriageRegistration} from '../pre-triage-form';

const props = defineProps<{context: PreTriageApiContext}>();
const emit = defineEmits<{error: [message: string]}>();
const form = defineModel<PreTriageRegistrationInput>({required: true});
const lookingUp = ref(false);

// 根据出生日期计算天、月或周岁，保持旧页面婴幼儿年龄单位规则。
function calculateAge(value: string) {
  if (!value) {
    form.value.cstAge = '';
    form.value.cstAgeCod = '0';
    return;
  }
  const birth = new Date(`${value}T00:00:00`);
  const days = Math.floor((Date.now() - birth.getTime()) / 86400000);
  if (!Number.isFinite(days) || days < 0) return;
  if (days <= 30) Object.assign(form.value, {cstAge: String(days), cstAgeCod: '2'});
  else if (days < 365) Object.assign(form.value, {cstAge: String(Math.floor(days / 30)), cstAgeCod: '1'});
  else Object.assign(form.value, {cstAge: String(Math.floor(days / 365)), cstAgeCod: '0'});
}

// 调用医院读卡入口；未接入本地硬件服务时明确失败，不生成模拟患者。
function readCard(cardType: string) {
  ElMessage.warning(`当前浏览器未连接${cardType}读卡服务，请手工输入就诊卡号`);
}

// 根据就诊卡调用真实接口，并完整回填患者最近一次预检登记。
async function lookupPatient() {
  if (!form.value.vstCad.trim()) {
    ElMessage.warning('请输入就诊卡号');
    return;
  }
  lookingUp.value = true;
  emit('error', '');
  try {
    const result = await lookupPreTriagePatient(props.context, form.value.vstCad);
    form.value = hydratePreTriageRegistration(result.registration || result.fields || {});
    ElMessage.success('已回填患者最近一次预检信息');
  } catch (error) {
    if (error instanceof PreTriageApiError && error.status === 404) ElMessage.warning('该就诊卡暂未建档');
    else emit('error', error instanceof Error ? error.message : '患者信息查询失败');
  } finally {
    lookingUp.value = false;
  }
}

</script>

<template>
  <section class="card-section">
    <div class="patient-avatar">{{ form.cstSexCod === '1' ? '女' : '男' }}</div>
    <div class="card-content">
      <div class="card-buttons">
        <ElButton type="primary" @click="readCard('健康卡')">健康卡</ElButton>
        <ElButton type="primary" @click="readCard('社保卡')">社保卡</ElButton>
        <ElButton type="success" @click="readCard('电子健康卡')">电子健康卡</ElButton>
        <ElButton type="success" @click="readCard('电子社保卡')">电子社保卡</ElButton>
      </div>
      <ElFormItem label="就诊卡" prop="vstCad" label-width="72px">
        <ElInput v-model="form.vstCad" placeholder="就诊卡" @keyup.enter="lookupPatient">
          <template #append>
            <ElButton :icon="Search" :loading="lookingUp" title="查询患者" @click="lookupPatient" />
          </template>
        </ElInput>
      </ElFormItem>
      <ElFormItem label="预检时间" prop="emgDat" label-width="72px">
        <ElDatePicker v-model="form.emgDat" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" format="YYYY-MM-DD HH:mm:ss" />
      </ElFormItem>
    </div>
  </section>

  <section class="patient-section">
    <div class="patient-row">
      <ElFormItem label="姓名" prop="cstNam"><ElInput v-model="form.cstNam" /></ElFormItem>
      <ElFormItem label="性别"><ElSelect v-model="form.cstSexCod"><ElOption label="男" value="0" /><ElOption label="女" value="1" /></ElSelect></ElFormItem>
      <ElFormItem label="出生日期"><ElDatePicker v-model="form.bthDat" type="date" value-format="YYYY-MM-DD" @change="calculateAge" /></ElFormItem>
    </div>
    <div class="patient-row age-row">
      <ElFormItem label="年龄" prop="cstAge"><ElInput v-model="form.cstAge" /></ElFormItem>
      <ElFormItem label-width="0"><ElSelect v-model="form.cstAgeCod"><ElOption label="岁" value="0" /><ElOption label="月" value="1" /><ElOption label="天" value="2" /></ElSelect></ElFormItem>
      <ElFormItem label="联系方式"><ElInput v-model="form.pheNbr" /></ElFormItem>
    </div>
    <div class="patient-row identity-row">
      <ElFormItem label="身份证号"><ElInput v-model="form.idNbr" /></ElFormItem>
      <ElFormItem label="联系地址"><ElInput v-model="form.cstAdr" /></ElFormItem>
    </div>
  </section>
</template>

<style scoped>
.card-section, .patient-section { min-width: 0; border: 1px solid #e1e6ec; border-radius: 5px; }
.card-section { display: grid; grid-template-columns: 48px minmax(0, 1fr); gap: 6px; padding: 6px; }
.patient-avatar { display: grid; width: 42px; height: 58px; place-items: center; border-radius: 3px; color: #0c68d6; background: #edf5fd; font-size: 14px; font-weight: 700; }
.card-content { min-width: 0; }
.card-buttons { display: flex; gap: 3px; margin-bottom: 4px; }
.card-buttons :deep(.el-button) { min-width: 0; flex: 1; padding: 5px 6px; margin-left: 0; font-size: 10px; }
.patient-section { display: grid; align-content: center; padding: 5px 7px 0; }
.patient-row { display: grid; grid-template-columns: 0.8fr 0.7fr 1.2fr; gap: 4px; }
.age-row { grid-template-columns: 0.65fr 0.35fr 1fr; }
.identity-row { grid-template-columns: 1fr 1.3fr; }
</style>
