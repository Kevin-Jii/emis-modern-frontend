import {ElMessage} from 'element-plus';
import {updateInfusionLabelSort, type InfusionLabel} from '../infusion-label-api';
import type {InfusionLabelsLoading} from './infusion-labels-use-loading';
import type {InfusionLabelsState} from './infusion-labels-use-state';

export type InfusionLabelsSelectionDeps = {state: InfusionLabelsState; loading: InfusionLabelsLoading};

export function useInfusionLabelsSelection(deps: InfusionLabelsSelectionDeps) {
  const {
    context, labels, selectedPrescriptionNumbers, permissions, isSorting,
    draggingPrescriptionNumber, allPageLabelsSelected
  } = deps.state;
  const {loadLabels} = deps.loading;

  /** 切换单张输液贴选择状态，选择结果仅作用于当前页打印。 */
  function toggleLabel(label: InfusionLabel) {
    const selected = new Set(selectedPrescriptionNumbers.value);
    if (selected.has(label.prescriptionNumber)) {
      selected.delete(label.prescriptionNumber);
    } else {
      selected.add(label.prescriptionNumber);
    }
    selectedPrescriptionNumbers.value = [...selected];
  }

  /** 在当前页全选和全不选之间切换，不跨页隐式打印。 */
  function toggleAllPageLabels() {
    selectedPrescriptionNumbers.value = allPageLabelsSelected.value
      ? []
      : labels.value.map(label => label.prescriptionNumber);
  }

  /** 记录正在拖拽的处方号，实际排序只在放置后提交。 */
  function startLabelDrag(label: InfusionLabel) {
    if (!permissions.value.update || isSorting.value) {
      return;
    }
    draggingPrescriptionNumber.value = label.prescriptionNumber;
  }

  /** 将拖拽标签移动到目标排序值；后端会再次验证目标处方的数据范围。 */
  async function dropLabel(target: InfusionLabel) {
    const source = draggingPrescriptionNumber.value;
    draggingPrescriptionNumber.value = '';
    if (!source || source === target.prescriptionNumber || !permissions.value.update || isSorting.value) {
      return;
    }
    isSorting.value = true;
    try {
      await updateInfusionLabelSort(context.value, source, target.sortOrder);
      ElMessage.success('排序已保存');
      await loadLabels();
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '排序保存失败');
    } finally {
      isSorting.value = false;
    }
  }

  return {toggleLabel, toggleAllPageLabels, startLabelDrag, dropLabel};
}
