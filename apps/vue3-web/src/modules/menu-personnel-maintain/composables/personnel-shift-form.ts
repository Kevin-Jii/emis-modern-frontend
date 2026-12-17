import {computed, reactive, ref, type ComputedRef, type Ref} from 'vue';
import {ElMessage} from 'element-plus';
import {
  PersonnelMaintainApiError,
  type PersonnelMaintainApiContext
} from '../personnel-maintain-api';
import {
  createPersonnelShift,
  formatPersonnelShiftDuration,
  personnelShiftDurationMinutes,
  updatePersonnelShift,
  type PersonnelShift,
  type PersonnelShiftCreateInput
} from '../personnel-shift-maintenance-api';
import {
  emptyShiftForm,
  shiftErrorText,
  type PersonnelShiftDialogMode,
  type PersonnelShiftForm
} from './personnel-shift-shared';

export type PersonnelShiftFormDeps = {
  context: ComputedRef<PersonnelMaintainApiContext>;
  canCreate: ComputedRef<boolean>;
  canUpdate: ComputedRef<boolean>;
  isRowBusy: (banciId: number) => boolean;
  loadShifts: () => Promise<void>;
  pageNum: Ref<number>;
};

export function usePersonnelShiftForm(deps: PersonnelShiftFormDeps) {
  const {context, canCreate, canUpdate, isRowBusy, loadShifts, pageNum} = deps;

  const isSaving = ref(false);
  const formError = ref('');
  const dialogMode = ref<PersonnelShiftDialogMode>(null);
  const shiftForm = reactive<PersonnelShiftForm>(emptyShiftForm());

  const dialogOpen = computed({
    get: () => dialogMode.value !== null,
    set: (value: boolean) => {
      if (!value) closeDialog();
    }
  });

  const dialogTitle = computed(() => dialogMode.value === 'edit' ? '编辑班次' : '新增班次');

  const formEnabled = computed({
    get: () => shiftForm.useflag === 1,
    set: (value: boolean) => {
      shiftForm.useflag = value ? 1 : 0;
    }
  });

  const durationMinutes = computed(() => personnelShiftDurationMinutes(shiftForm.startBsz, shiftForm.endBsz));

  const durationLabel = computed(() => formatPersonnelShiftDuration(shiftForm.startBsz, shiftForm.endBsz) || '待选择有效时间');

  const overnight = computed(() => {
    if (!durationMinutes.value) return false;
    return shiftForm.endBsz < shiftForm.startBsz;
  });

  const previewStyle = computed(() => ({
    color: shiftForm.qjColor,
    backgroundColor: shiftForm.bjColor,
    fontSize: `${shiftForm.typefaceSize}px`,
    fontWeight: shiftForm.bold ? '700' : '400'
  }));

  function openCreateDialog() {
    if (!canCreate.value) return;
    Object.assign(shiftForm, emptyShiftForm());
    formError.value = '';
    dialogMode.value = 'create';
  }

  function openEditDialog(row: PersonnelShift) {
    if (!canUpdate.value || row.useflag === 1 || isRowBusy(row.banciId)) return;
    Object.assign(shiftForm, {
      banciId: row.banciId,
      banciName: row.banciName,
      startBsz: row.startBsz,
      endBsz: row.endBsz,
      qjColor: row.qjColor || '#17303D',
      bjColor: row.bjColor || '#E8F5F7',
      typefaceSize: row.typefaceSize || 14,
      bold: row.bold,
      useflag: row.useflag,
      version: row.version
    });
    formError.value = '';
    dialogMode.value = 'edit';
  }

  function closeDialog(force = false) {
    if (isSaving.value && !force) return;
    dialogMode.value = null;
    formError.value = '';
  }

  function normalizeColor(value: string) {
    return value.trim().toUpperCase();
  }

  function normalizeFormColor(field: 'qjColor' | 'bjColor') {
    const value = normalizeColor(shiftForm[field]);
    if (/^#[0-9A-F]{6}$/.test(value)) shiftForm[field] = value;
  }

  function validateForm() {
    shiftForm.banciName = shiftForm.banciName.trim();
    shiftForm.qjColor = normalizeColor(shiftForm.qjColor);
    shiftForm.bjColor = normalizeColor(shiftForm.bjColor);
    if (!shiftForm.banciName) {
      formError.value = '请填写班次名称';
      return false;
    }
    if (shiftForm.banciName.length > 100) {
      formError.value = '班次名称不能超过 100 个字符';
      return false;
    }
    const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
    if (!timePattern.test(shiftForm.startBsz) || !timePattern.test(shiftForm.endBsz)) {
      formError.value = '请选择有效的开始和结束时间';
      return false;
    }
    if (shiftForm.startBsz === shiftForm.endBsz) {
      formError.value = '开始时间和结束时间不能相同';
      return false;
    }
    if (!/^#[0-9A-F]{6}$/.test(shiftForm.qjColor) || !/^#[0-9A-F]{6}$/.test(shiftForm.bjColor)) {
      formError.value = '文字颜色和背景颜色必须使用 6 位十六进制色值';
      return false;
    }
    if (!Number.isInteger(shiftForm.typefaceSize) || shiftForm.typefaceSize < 8 || shiftForm.typefaceSize > 72) {
      formError.value = '字号必须是 8 到 72 之间的整数';
      return false;
    }
    if (dialogMode.value === 'edit' && (!shiftForm.banciId || !shiftForm.version)) {
      formError.value = '班次版本已失效，请刷新后重新编辑';
      return false;
    }
    return true;
  }

  async function saveShift() {
    if (!dialogMode.value || isSaving.value || !validateForm()) return;
    isSaving.value = true;
    formError.value = '';
    const input: PersonnelShiftCreateInput = {
      banciName: shiftForm.banciName,
      startBsz: shiftForm.startBsz,
      endBsz: shiftForm.endBsz,
      qjColor: shiftForm.qjColor,
      bjColor: shiftForm.bjColor,
      typefaceSize: shiftForm.typefaceSize,
      bold: shiftForm.bold,
      useflag: shiftForm.useflag
    };
    try {
      if (dialogMode.value === 'edit') {
        await updatePersonnelShift(context.value, {...input, banciId: shiftForm.banciId, version: shiftForm.version});
        ElMessage.success('班次已保存');
      } else {
        await createPersonnelShift(context.value, input);
        pageNum.value = 1;
        ElMessage.success('班次已新增');
      }
      closeDialog(true);
      await loadShifts();
    } catch (error) {
      const message = shiftErrorText(error, '班次保存失败');
      if (error instanceof PersonnelMaintainApiError && error.status === 409) {
        ElMessage.error(message);
        closeDialog(true);
        await loadShifts();
      } else {
        formError.value = message;
      }
    } finally {
      isSaving.value = false;
    }
  }

  return {
    isSaving,
    formError,
    dialogMode,
    shiftForm,
    dialogOpen,
    dialogTitle,
    formEnabled,
    durationMinutes,
    durationLabel,
    overnight,
    previewStyle,
    openCreateDialog,
    openEditDialog,
    closeDialog,
    normalizeFormColor,
    saveShift
  };
}
