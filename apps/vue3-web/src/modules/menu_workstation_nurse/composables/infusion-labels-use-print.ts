import {ElMessage} from 'element-plus';
import {
  createInfusionLabelPrintJob,
  type InfusionLabelPrintResult
} from '../infusion-label-api';
import type {InfusionLabelsLoading} from './infusion-labels-use-loading';
import type {InfusionLabelsState} from './infusion-labels-use-state';

export type InfusionLabelsPrintDeps = {state: InfusionLabelsState; loading: InfusionLabelsLoading};

export function useInfusionLabelsPrint(deps: InfusionLabelsPrintDeps) {
  const {
    context, selectedPrescriptionNumbers, printModeInProgress, isPrintSubmitting,
    previewVisible, previewUrl, previewFileName
  } = deps.state;
  const {loadLabels} = deps.loading;

  /** 创建预览或打印任务，防止同一批处方在请求处理中重复提交。 */
  async function submitPrint(mode: 'PREVIEW' | 'PRINT') {
    if (isPrintSubmitting.value || selectedPrescriptionNumbers.value.length === 0) {
      return;
    }
    printModeInProgress.value = mode;
    try {
      const result = await createInfusionLabelPrintJob(context.value, selectedPrescriptionNumbers.value, mode);
      if (mode === 'PREVIEW') {
        openPreview(result);
      } else {
        ElMessage.success(`打印任务已提交，共 ${result.labelCount} 张`);
        await loadLabels();
      }
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : mode === 'PREVIEW' ? '预览生成失败' : '打印任务提交失败');
    } finally {
      printModeInProgress.value = undefined;
    }
  }

  /** 将后端 base64 预览转为临时 Blob URL，并释放上一份预览资源。 */
  function openPreview(result: InfusionLabelPrintResult) {
    if (!result.previewContent || !result.contentType) {
      ElMessage.error('打印服务未返回可预览文件');
      return;
    }
    releasePreviewUrl();
    const binary = window.atob(result.previewContent);
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    previewUrl.value = URL.createObjectURL(new Blob([bytes], {type: result.contentType}));
    previewFileName.value = result.fileName || '输液贴预览.pdf';
    previewVisible.value = true;
  }

  /** 下载当前已生成的预览文件，不重新请求 PrintService。 */
  function downloadPreview() {
    if (!previewUrl.value) {
      return;
    }
    const anchor = document.createElement('a');
    anchor.href = previewUrl.value;
    anchor.download = previewFileName.value;
    anchor.click();
  }

  /** 释放浏览器生成的预览 URL，避免连续预览占用内存。 */
  function releasePreviewUrl() {
    if (previewUrl.value) {
      URL.revokeObjectURL(previewUrl.value);
      previewUrl.value = '';
    }
  }

  return {submitPrint, openPreview, downloadPreview, releasePreviewUrl};
}
