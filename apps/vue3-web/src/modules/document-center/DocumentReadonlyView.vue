<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch} from 'vue';
import type {DocumentRecord} from './document-center-api';
import {
  renderPageTokens, renderReadonlyDocumentRegions, type DocumentTemplateWithRegions
} from './document-rendering';
import {
  createTemplateDesignerCss, DOCUMENT_FOOTER_HEIGHT_MM, DOCUMENT_HEADER_HEIGHT_MM, measureTemplatePagination,
  resolveTemplatePaperLayout
} from './template-paper-layout';
import {periodontalChartScaleForContentWidth} from './periodontal-chart';

const PAGE_GAP_PX = 20;

const props = withDefaults(defineProps<{
  document: DocumentRecord;
  template: DocumentTemplateWithRegions;
  hospitalName?: string;
  doctorName?: string;
}>(), {
  hospitalName: '',
  doctorName: ''
});

const scopeId = `document-readonly-${useId().replaceAll(':', '')}`;
const scopeSelector = `[data-document-readonly-scope="${scopeId}"]`;
const bodyHost = ref<HTMLElement>();
const pageCount = ref(1);
const paperLayout = computed(() => resolveTemplatePaperLayout(
  props.template.paperSize,
  props.template.orientation,
  props.template.margins
));
const headerHeightMm = computed(() => props.template.headerHtml?.trim() ? DOCUMENT_HEADER_HEIGHT_MM : 0);
const footerHeightMm = computed(() => props.template.footerHtml?.trim() ? DOCUMENT_FOOTER_HEIGHT_MM : 0);
const bodyHeightMm = computed(() => Math.max(
  1,
  paperLayout.value.contentHeightMm - headerHeightMm.value - footerHeightMm.value
));
const regions = computed(() => renderReadonlyDocumentRegions({
  document: props.document,
  template: props.template,
  hospitalName: props.hospitalName,
  doctorName: props.doctorName
}));
const pageNumbers = computed(() => Array.from({length: pageCount.value}, (_, index) => index + 1));
const paperStyle = computed(() => ({
  '--periodontal-chart-scale': periodontalChartScaleForContentWidth(paperLayout.value.contentWidthMm),
  '--document-paper-width': `${paperLayout.value.widthMm}mm`,
  '--document-paper-height': `${paperLayout.value.heightMm}mm`,
  '--document-content-width': `${paperLayout.value.contentWidthMm}mm`,
  '--document-body-height': `${bodyHeightMm.value}mm`,
  '--document-margin-top': `${paperLayout.value.margins.top}mm`,
  '--document-margin-right': `${paperLayout.value.margins.right}mm`,
  '--document-margin-bottom': `${paperLayout.value.margins.bottom}mm`,
  '--document-margin-left': `${paperLayout.value.margins.left}mm`,
  '--document-header-height': `${headerHeightMm.value}mm`,
  '--document-footer-height': `${footerHeightMm.value}mm`,
  '--document-page-gap': `${PAGE_GAP_PX}px`,
  '--document-flow-gap': `calc(${paperLayout.value.margins.left + paperLayout.value.margins.right}mm + ${PAGE_GAP_PX}px)`,
  '--document-deck-width': `calc(${paperLayout.value.widthMm * pageCount.value}mm + ${PAGE_GAP_PX * (pageCount.value - 1)}px)`
}));

let paginationFrame = 0;
let resizeObserver: ResizeObserver | undefined;
let scopedStyleElement: HTMLStyleElement | undefined;

function updatePagination() {
  paginationFrame = 0;
  const host = bodyHost.value;
  if (!host || props.template.paperSize === 'LABEL' || !paperLayout.value.isContentAreaValid) {
    pageCount.value = 1;
    return;
  }
  pageCount.value = Math.max(1, measureTemplatePagination(host).pageCount);
}

function schedulePagination() {
  if (typeof window === 'undefined') return;
  if (paginationFrame) window.cancelAnimationFrame(paginationFrame);
  paginationFrame = window.requestAnimationFrame(() => {
    paginationFrame = window.requestAnimationFrame(updatePagination);
  });
}

function updateScopedPrintCss() {
  if (!scopedStyleElement) return;
  scopedStyleElement.textContent = createTemplateDesignerCss(props.template.printCss || '', scopeSelector);
}

function headerHtml(pageNumber: number) {
  return renderPageTokens(regions.value.headerHtml, pageNumber, pageCount.value);
}

function footerHtml(pageNumber: number) {
  return renderPageTokens(regions.value.footerHtml, pageNumber, pageCount.value);
}

watch(bodyHost, host => {
  resizeObserver?.disconnect();
  resizeObserver = undefined;
  if (host && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(schedulePagination);
    resizeObserver.observe(host);
  }
  schedulePagination();
});
watch(() => props.template.printCss, () => {
  updateScopedPrintCss();
  void nextTick(schedulePagination);
});
watch(() => [
  regions.value.bodyHtml,
  props.template.paperSize,
  props.template.orientation,
  props.template.margins.top,
  props.template.margins.right,
  props.template.margins.bottom,
  props.template.margins.left
], () => {
  pageCount.value = 1;
  void nextTick(schedulePagination);
});

onMounted(() => {
  scopedStyleElement = globalThis.document.createElement('style');
  scopedStyleElement.dataset.documentReadonlyStyle = scopeId;
  globalThis.document.head.append(scopedStyleElement);
  updateScopedPrintCss();
  schedulePagination();
  void globalThis.document.fonts.ready.then(schedulePagination);
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  scopedStyleElement?.remove();
  scopedStyleElement = undefined;
  if (paginationFrame) window.cancelAnimationFrame(paginationFrame);
});
</script>

<template>
  <section
    class="document-readonly-view"
    :data-document-readonly-scope="scopeId"
    :style="paperStyle"
    aria-label="文书只读预览"
  >
    <div class="document-readonly-stage">
      <div class="document-readonly-deck" :class="`is-${props.template.paperSize.toLowerCase()}`">
        <div class="document-readonly-sheets">
          <section v-for="pageNumber in pageNumbers" :key="pageNumber" class="document-readonly-paper">
            <header class="document-readonly-header" v-html="headerHtml(pageNumber)"></header>
            <footer class="document-readonly-footer" v-html="footerHtml(pageNumber)"></footer>
          </section>
        </div>
        <article
          ref="bodyHost"
          class="document-readonly-body"
          @load.capture="schedulePagination"
          @error.capture="schedulePagination"
          v-html="regions.bodyHtml"
        ></article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.document-readonly-view {
  width: 100%;
  min-width: 0;
  max-width: 100%;
  min-height: 0;
  color: #263844;
  background: #edf1f3;
  font-family: Georgia, 'Times New Roman', 'Songti SC', serif;
  font-size: 14px;
  line-height: 1.7;
  overflow: auto;
}
.document-readonly-stage {
  width: max-content;
  min-width: 100%;
  padding: 16px 16px 36px;
  box-sizing: border-box;
}
.document-readonly-deck {
  position: relative;
  width: var(--document-deck-width);
  min-width: var(--document-paper-width);
  height: var(--document-paper-height);
  margin: 0 auto;
}
.document-readonly-sheets {
  position: absolute;
  z-index: 0;
  inset: 0;
  display: flex;
  gap: var(--document-page-gap);
}
.document-readonly-paper {
  position: relative;
  width: var(--document-paper-width);
  height: var(--document-paper-height);
  flex: 0 0 auto;
  overflow: hidden;
  background: #fff;
  box-shadow: 0 2px 8px rgb(35 54 66 / 14%);
}
.document-readonly-header,
.document-readonly-footer {
  position: absolute;
  left: var(--document-margin-left);
  width: var(--document-content-width);
  overflow: hidden;
  color: inherit;
}
.document-readonly-header {
  top: var(--document-margin-top);
  height: var(--document-header-height);
}
.document-readonly-footer {
  bottom: var(--document-margin-bottom);
  height: var(--document-footer-height);
}
.document-readonly-body {
  position: absolute;
  z-index: 1;
  top: calc(var(--document-margin-top) + var(--document-header-height));
  left: var(--document-margin-left);
  width: var(--document-content-width);
  min-width: 0;
  height: var(--document-body-height);
  min-height: 0;
  margin: 0;
  padding: 0;
  column-width: var(--document-content-width);
  column-gap: var(--document-flow-gap);
  column-fill: auto;
  overflow: visible;
  color: inherit;
  background: transparent;
  overflow-wrap: anywhere;
  user-select: text;
}
.document-readonly-deck.is-label .document-readonly-body {
  column-width: auto;
  column-gap: normal;
  overflow: hidden;
}
.document-readonly-body :deep(h1),
.document-readonly-body :deep(h2),
.document-readonly-body :deep(h3),
.document-readonly-body :deep(h4) {
  break-after: avoid-column;
}
.document-readonly-body :deep(p) {
  orphans: 2;
  widows: 2;
}
.document-readonly-deck:not(.is-label) .document-readonly-body :deep(:where(article, aside, blockquote, div, dl, fieldset, form, main, nav, ol, section, ul):not(figure *)) {
  height: auto !important;
  max-height: none !important;
  overflow: visible !important;
}
.document-readonly-body :deep(.tableWrapper) {
  max-width: 100%;
  overflow: visible;
  break-inside: auto;
}
.document-readonly-body :deep(.document-protected-block) {
  break-inside: auto;
}
.document-readonly-deck:not(.is-label) .document-readonly-body :deep(figure[data-periodontal-chart]) {
  break-inside: auto !important;
}
.document-readonly-deck:not(.is-label) .document-readonly-body :deep(figure[data-periodontal-chart-type="periodontal"]) {
  width: 1100px !important;
  max-width: none !important;
  overflow: visible !important;
  zoom: var(--periodontal-chart-scale) !important;
}
.document-readonly-body :deep(.document-inline-entry) {
  display: grid;
  grid-template-columns: max-content minmax(8em, 1fr);
  align-items: stretch;
  column-gap: 12px;
  min-width: 0;
  break-inside: avoid;
}
.document-readonly-body :deep(.document-inline-entry > .document-protected-block) {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
}
.document-readonly-body :deep(.document-inline-entry > .document-protected-block > :first-child),
.document-readonly-body :deep(.document-inline-entry-content) {
  margin-top: 0;
  margin-bottom: 0;
}
.document-readonly-body :deep(.document-inline-entry-content) {
  min-width: 8em;
  min-height: 1.75em;
}
.document-readonly-body :deep(.document-fillable-underline) {
  display: inline-block;
  min-width: 6em;
  padding: 0 3px;
  border-bottom: 1px solid currentColor;
  text-decoration: none;
}
.document-readonly-body :deep(.document-inline-textbox) {
  display: inline-flex;
  align-items: baseline;
  border: 0;
  outline: 0;
  color: #1677ff;
  background: transparent;
  vertical-align: baseline;
}
.document-readonly-body :deep(.document-inline-textbox-content) {
  display: inline-block;
  min-width: 6em;
  color: #1677ff;
  text-align: center;
  white-space: pre-wrap;
}
.document-readonly-body :deep(.document-inline-textbox-content:empty::before) {
  color: #5b9cff;
  content: attr(data-document-textbox-placeholder);
}
.document-readonly-view :deep(img) {
  width: auto;
  max-width: 100%;
  object-fit: contain;
  break-inside: avoid;
}
.document-readonly-body :deep(img) {
  max-height: var(--document-body-height);
}
.document-readonly-view :deep(table) {
  width: 100%;
  max-width: 100%;
  border-collapse: collapse;
  break-inside: auto;
}
.document-readonly-view :deep(thead) {
  display: table-header-group;
}
.document-readonly-view :deep(th),
.document-readonly-view :deep(td) {
  min-width: 36px;
  padding: 6px;
  border: 1px solid #9eabb3;
  vertical-align: top;
}
.document-readonly-view :deep(tr),
.document-readonly-view :deep(figure),
.document-readonly-view :deep(hr) {
  break-inside: avoid;
}
.document-readonly-view :deep(pre) {
  max-width: 100%;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
@media (max-width: 620px) {
  .document-readonly-stage { padding: 10px 10px 30px; }
}
</style>
