<script setup lang="ts">
import {computed, ref} from 'vue';
import type {AuthUser} from '@emis/shared-store';
import {ElAlert, ElForm, ElFormItem, ElOption, ElSelect} from 'element-plus';
import ClinicalAssessmentsSection from '../pre-triage/components/ClinicalAssessmentsSection.vue';
import MassCasualtySection from '../pre-triage/components/MassCasualtySection.vue';
import NrsAssessmentSection from '../pre-triage/components/NrsAssessmentSection.vue';
import OtherAssessmentsSection from '../pre-triage/components/OtherAssessmentsSection.vue';
import PatientConditionSection from '../pre-triage/components/PatientConditionSection.vue';
import PatientDispositionSection from '../pre-triage/components/PatientDispositionSection.vue';
import PatientInformationSection from '../pre-triage/components/PatientInformationSection.vue';
import PreliminaryImpressionSection from '../pre-triage/components/PreliminaryImpressionSection.vue';
import TriageOptionsSection from '../pre-triage/components/TriageOptionsSection.vue';
import TriageScoreSection from '../pre-triage/components/TriageScoreSection.vue';
import TriageSidebar from '../pre-triage/components/TriageSidebar.vue';
import VitalSignsSection from '../pre-triage/components/VitalSignsSection.vue';
import {dictionaryOptions} from '../pre-triage/pre-triage-form';
import {preTriageOptionLabel, preTriageOptionValue} from '../pre-triage/pre-triage-api';
import RegisterEditActions from './RegisterEditActions.vue';
import RegisterEditDepartmentDialog from './RegisterEditDepartmentDialog.vue';
import RegisterEditOutcomeDialog from './RegisterEditOutcomeDialog.vue';
import {useRegisterEditPage} from './composables/register-edit-use-page';
import type {RegisterEditApiContext} from './register-edit-api';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null};

const props = defineProps<Props>();
const apiContext = computed<RegisterEditApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));
const {
  form, dictionaries, loading, saving, errorMessage, outcomeOpen, departmentOpen,
  emgSeq, canUpdate, reload, save, selectDepartment
} = useRegisterEditPage(() => apiContext.value);
const escortOptions = computed(() => dictionaryOptions(dictionaries.value, 'psry', 'cmp_psn_cod', 'cmppsncod'));
const feverScreeningOpen = ref(false);

function setErrorMessage(message: string) {
  errorMessage.value = message;
}
</script>

<template>
  <section class="register-edit-page" v-loading="loading" style="--emis-primary: #0c68d6">
    <ElAlert v-if="errorMessage" class="page-alert" type="error" show-icon :title="errorMessage" @close="errorMessage = ''" />
    <ElAlert
      v-else-if="!emgSeq"
      class="page-alert"
      type="warning"
      :closable="false"
      show-icon
      title="请从患者列表进入登记编辑，并携带患者就诊序号 emgSeq"
    />

    <ElForm class="register-form" :model="form" size="small" label-position="right" label-suffix="：">
      <header class="register-header">
        <PatientInformationSection v-model="form" :context="apiContext" @error="setErrorMessage" />
        <TriageScoreSection v-model="form" :dictionaries="dictionaries" />
      </header>

      <div class="register-content">
        <main class="register-main">
          <TriageOptionsSection v-model="form" :dictionaries="dictionaries" />
          <section class="escort-row">
            <ElFormItem label="陪送人员" required>
              <ElSelect v-model="form.cmpPsnCod" filterable clearable placeholder="请选择陪送人员">
                <ElOption
                  v-for="option in escortOptions"
                  :key="preTriageOptionValue(option)"
                  :label="preTriageOptionLabel(option)"
                  :value="preTriageOptionValue(option)"
                />
              </ElSelect>
            </ElFormItem>
          </section>
          <section class="clinical-form">
            <VitalSignsSection v-model="form" :form-parameters="[]" />
            <PatientConditionSection v-model="form" :dictionaries="dictionaries" />
            <ClinicalAssessmentsSection v-model="form" :dictionaries="dictionaries" />
            <PreliminaryImpressionSection v-model="form" :context="apiContext" :dictionaries="dictionaries" @error="setErrorMessage" />
            <PatientDispositionSection v-model="form" :dictionaries="dictionaries" />
            <MassCasualtySection v-model="form" :context="apiContext" />
            <NrsAssessmentSection v-model="form" :dictionaries="dictionaries" />
            <OtherAssessmentsSection
              v-model="form"
              v-model:fever-open="feverScreeningOpen"
              :context="apiContext"
              :dictionaries="dictionaries"
              :user="user"
              @error="setErrorMessage"
            />
          </section>
        </main>
        <aside class="register-tools" aria-label="登记编辑操作区">
          <TriageSidebar v-model="form" :dictionaries="dictionaries" />
          <RegisterEditActions
            :saving="saving"
            :disabled="!canUpdate"
            @save="save"
            @reload="reload"
            @outcomes="outcomeOpen = true"
            @departments="departmentOpen = true"
          />
        </aside>
      </div>
    </ElForm>

    <RegisterEditOutcomeDialog v-model="outcomeOpen" :context="apiContext" :emg-seq="emgSeq" />
    <RegisterEditDepartmentDialog v-model="departmentOpen" :context="apiContext" @select="selectDepartment" />
  </section>
</template>

<style scoped>
.register-edit-page { display: flex; min-width: 900px; height: 100%; min-height: 0; flex-direction: column; overflow: hidden; color: #303133; background: #f5f7fa; font-size: 12px; }
.page-alert { flex: 0 0 auto; margin: 6px 8px 0; }
.register-form { display: flex; min-height: 0; flex: 1; flex-direction: column; overflow: hidden; }
.register-header { display: grid; min-height: 108px; flex: 0 0 auto; grid-template-columns: minmax(290px, 7fr) minmax(390px, 9fr) minmax(250px, 6fr); gap: 6px; padding: 6px 8px; border-bottom: 1px solid #dce2e9; background: #fff; }
.register-content { display: grid; min-height: 0; flex: 1; grid-template-columns: minmax(0, 1fr) 246px; align-items: stretch; gap: 6px; padding: 6px 8px 8px; overflow: hidden; }
.register-main { min-width: 0; min-height: 0; overflow: auto; overscroll-behavior: contain; border: 1px solid #dde3ea; border-radius: 4px; background: #fff; scrollbar-gutter: stable; }
.register-tools { display: flex; min-width: 0; min-height: 0; flex-direction: column; gap: 6px; overflow: auto; overscroll-behavior: contain; scrollbar-gutter: stable; }
.escort-row { padding: 6px 9px 0; }
.clinical-form { padding: 6px 9px 1px; }
.register-edit-page :deep(.el-form-item) { margin-bottom: 4px; }
.register-edit-page :deep(.el-form-item__label) { height: auto; padding: 0 5px 0 0; color: #5e6b7b; font-size: 11px; line-height: 28px; }
.register-edit-page :deep(.el-select) { width: 100%; }
@media (max-width: 1100px) {
  .register-header { grid-template-columns: 1fr 1.35fr; }
  .register-header :deep(.score-section) { grid-column: 1 / -1; }
}
</style>
