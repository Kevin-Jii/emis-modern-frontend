import {computed, onMounted, ref, watch} from 'vue';
import {useRoute} from 'vue-router';
import {ElMessage} from 'element-plus';
import {
  getPreTriageDictionaries,
  type PreTriageDictionaryOption
} from '../../pre-triage/pre-triage-api';
import {
  getRegisterEditBeds,
  getRegisterEditDetail,
  getRegisterEditDictionaries,
  saveRegisterEdit,
  type RegisterEditApiContext
} from '../register-edit-api';
import {
  bedsToDictionaryOptions,
  createEmptyRegisterEditForm,
  hydrateRegisterEditForm,
  mergeRegisterEditDictionaries,
  registerEditSaveFields,
  validateRegisterEditForm,
  type RegisterEditForm
} from '../register-edit-form';

export function useRegisterEditPage(context: () => RegisterEditApiContext) {
  const route = useRoute();
  const form = ref<RegisterEditForm>(createEmptyRegisterEditForm());
  const dictionaries = ref<Record<string, PreTriageDictionaryOption[]>>({});
  const loading = ref(false);
  const saving = ref(false);
  const errorMessage = ref('');
  const outcomeOpen = ref(false);
  const departmentOpen = ref(false);
  const emgSeq = computed(() => String(route.query.emgSeq || form.value.emgSeq || '').trim());
  const canUpdate = computed(() => form.value.version > 0);

  async function loadDictionaries() {
    const [legacyResult, pageResult] = await Promise.allSettled([
      getRegisterEditDictionaries(context()),
      getPreTriageDictionaries({
        apiBaseUrl: context().apiBaseUrl,
        projectId: context().projectId,
        accessToken: context().accessToken
      })
    ]);
    const legacy = legacyResult.status === 'fulfilled' ? legacyResult.value : {};
    const page = pageResult.status === 'fulfilled' ? pageResult.value : {};
    if (legacyResult.status === 'rejected' && pageResult.status === 'rejected') {
      throw legacyResult.reason;
    }
    dictionaries.value = mergeRegisterEditDictionaries(legacy, page);
  }

  async function loadBeds() {
    if (!emgSeq.value) return;
    const beds = await getRegisterEditBeds(context(), emgSeq.value);
    dictionaries.value = {
      ...dictionaries.value,
      lgcw: bedsToDictionaryOptions(beds, '290'),
      lqcw: bedsToDictionaryOptions(beds, '291'),
      fscw: bedsToDictionaryOptions(beds, '292')
    };
  }

  async function loadDetail() {
    if (!emgSeq.value) {
      errorMessage.value = '请从患者列表进入登记编辑，并携带患者就诊序号 emgSeq';
      return;
    }
    const detail = await getRegisterEditDetail(context(), emgSeq.value);
    form.value = hydrateRegisterEditForm(detail);
  }

  async function reload() {
    loading.value = true;
    errorMessage.value = '';
    try {
      await loadDictionaries();
      await loadBeds();
      await loadDetail();
    } catch (error) {
      errorMessage.value = error instanceof Error ? error.message : '登记编辑数据加载失败';
    } finally {
      loading.value = false;
    }
  }

  async function save() {
    const message = validateRegisterEditForm(form.value);
    if (message) {
      ElMessage.error(message);
      return;
    }
    if (!emgSeq.value || form.value.version <= 0) {
      ElMessage.error('当前登记缺少有效版本，无法保存');
      return;
    }
    saving.value = true;
    errorMessage.value = '';
    try {
      const saved = await saveRegisterEdit(
        context(),
        emgSeq.value,
        form.value.version,
        registerEditSaveFields(form.value)
      );
      form.value = hydrateRegisterEditForm(saved);
      ElMessage.success('保存成功');
    } catch (error) {
      errorMessage.value = error instanceof Error ? error.message : '登记编辑保存失败';
    } finally {
      saving.value = false;
    }
  }

  function selectDepartment(department: {comno: string; comcname: string}) {
    form.value.sqlDepCod = department.comno;
    departmentOpen.value = false;
  }

  watch(() => route.query.emgSeq, () => { void reload(); });
  onMounted(() => { void reload(); });

  return {
    form, dictionaries, loading, saving, errorMessage, outcomeOpen, departmentOpen,
    emgSeq, canUpdate, reload, save, selectDepartment
  };
}
