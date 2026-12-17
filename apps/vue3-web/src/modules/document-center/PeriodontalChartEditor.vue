<script setup lang="ts">
import PeriodontalArchPlot from './PeriodontalArchPlot.vue';
import {
  PERIODONTAL_LOWER_TEETH,
  PERIODONTAL_UPPER_TEETH,
  periodontalSiteShortLabel,
  type PeriodontalChartPayload
} from './periodontal-chart';
import {
  attachmentValue,
  eventNumber,
  isFurcationEligible,
  lowerBottomRows,
  lowerTopRows,
  quadrants,
  quadrantStyle,
  sitesFor,
  upperBottomRows,
  upperTopRows,
  type MarkerField,
  type NumberField
} from './composables/periodontal-chart-editor-shared';
import { usePeriodontalChartEditing } from './composables/usePeriodontalChartEditing';
import { usePeriodontalMeasurementFocus } from './composables/usePeriodontalMeasurementFocus';

const props = withDefaults(defineProps<{
  modelValue: PeriodontalChartPayload;
  patientName?: string;
}>(), { patientName: '' });

const emit = defineEmits<{
  'update:modelValue': [value: PeriodontalChartPayload];
}>();

const {
  summary,
  entryFor,
  toggleToothStatus,
  toggleImplant,
  setMobility,
  cycleFurcation,
  updateSiteNumber,
  toggleSiteMarker,
  setRowMarkers,
  setNote
} = usePeriodontalChartEditing(props, emit);

const { chartRoot, focusNextMeasurement } = usePeriodontalMeasurementFocus();
</script>

<template>
  <div ref="chartRoot" class="periodontal-chart-editor">
    <div class="periodontal-sheet" data-periodontal-sheet="true">
      <section class="jaw-section upper-jaw" aria-label="上颌牙周图">
        <template v-for="row in upperTopRows" :key="`upper-top-${row.key}`">
          <div class="sheet-row" :data-row-order="`upper-top:${row.key}`">
            <button v-if="row.kind === 'marker'" type="button" class="row-label marker-label"
              :title="`点击标记整行，按住 Shift 点击清除${row.label}`"
              @click="setRowMarkers(PERIODONTAL_UPPER_TEETH, row.side!, row.field as MarkerField, !$event.shiftKey)">{{
              row.label }}</button>
            <div v-else class="row-label">{{ row.label }}</div>

            <div class="quadrant-pair upper-pair">
              <div v-for="(quadrant, quadrantIndex) in quadrants(PERIODONTAL_UPPER_TEETH)" :key="quadrantIndex"
                class="quadrant-grid" :style="quadrantStyle(quadrant)">
                <div v-for="tooth in quadrant" :key="`${row.key}-${tooth}`" class="periodontal-cell"
                  :class="[`cell-${row.kind}`, { missing: entryFor(tooth).status === 'missing' }]">
                  <button v-if="row.kind === 'tooth'" type="button" class="tooth-number-button"
                    :class="{ missing: entryFor(tooth).status === 'missing' }" :title="`切换牙位 ${tooth} 缺失状态`"
                    @click="toggleToothStatus(tooth)"><span>{{ tooth }}</span></button>
                  <input v-else-if="row.kind === 'mobility'" class="measurement-input single-value" type="text"
                    inputmode="numeric" :disabled="entryFor(tooth).status === 'missing' || entryFor(tooth).implant"
                    :value="entryFor(tooth).mobility" :aria-label="`牙位 ${tooth} 松动度`"
                    @input="setMobility(tooth, eventNumber($event, 0, 3))" @keydown.enter="focusNextMeasurement" />
                  <button v-else-if="row.kind === 'implant'" type="button" class="implant-button"
                    :class="{ active: entryFor(tooth).implant }" :disabled="entryFor(tooth).status === 'missing'"
                    :aria-label="`牙位 ${tooth} 种植体`" :aria-pressed="entryFor(tooth).implant"
                    @click="toggleImplant(tooth)"><span></span></button>
                  <button v-else-if="row.kind === 'furcation' && isFurcationEligible(tooth)" type="button"
                    class="furcation-button"
                    :class="`grade-${entryFor(tooth).furcation[row.side === 'facial' ? 'facial' : 'oral']}`"
                    :disabled="entryFor(tooth).status === 'missing' || entryFor(tooth).implant"
                    :aria-label="`牙位 ${tooth} ${row.label}`"
                    @click="cycleFurcation(tooth, row.side!)"><span></span></button>
                  <div v-else-if="row.kind === 'marker'" class="three-part marker-parts">
                    <button v-for="site in sitesFor(tooth, row.side!)" :key="site" type="button" class="marker-button"
                      :class="[{ active: entryFor(tooth).sites[site][row.field as MarkerField] }, `marker-${row.field}`]"
                      :disabled="entryFor(tooth).status === 'missing'"
                      :aria-label="`牙位 ${tooth} ${periodontalSiteShortLabel(tooth, site)} ${row.label}`"
                      @click="toggleSiteMarker(tooth, site, row.field as MarkerField)"><span></span></button>
                  </div>
                  <div v-else-if="row.kind === 'number'" class="three-part number-parts">
                    <input v-for="site in sitesFor(tooth, row.side!)" :key="site" class="measurement-input"
                      :class="{ 'pd-high': row.field === 'probingDepth' && entryFor(tooth).sites[site].probingDepth >= 5 }"
                      type="text" inputmode="numeric" :disabled="entryFor(tooth).status === 'missing'"
                      :value="entryFor(tooth).sites[site][row.field as NumberField]"
                      :title="periodontalSiteShortLabel(tooth, site)"
                      :aria-label="`牙位 ${tooth} ${periodontalSiteShortLabel(tooth, site)} ${row.label}`"
                      @input="updateSiteNumber(tooth, site, row.field as NumberField, eventNumber($event, row.field === 'gingivalMargin' ? -20 : 0, 20))"
                      @keydown.enter="focusNextMeasurement" />
                  </div>
                  <div v-else-if="row.kind === 'attachment'" class="three-part attachment-parts">
                    <output v-for="site in sitesFor(tooth, row.side!)" :key="site"
                      :class="{ 'pd-high': attachmentValue(entryFor(tooth), site) >= 5 }">{{
                        attachmentValue(entryFor(tooth), site) }}</output>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </template>

        <div class="sheet-row plot-row" data-row-order="upper:plots">
          <div class="row-label"></div>
          <div class="plot-stack">
            <PeriodontalArchPlot view="upper-facial" :teeth="PERIODONTAL_UPPER_TEETH"
              :entries="props.modelValue.teeth" />
            <PeriodontalArchPlot view="upper-oral" :teeth="PERIODONTAL_UPPER_TEETH" :entries="props.modelValue.teeth" />
          </div>
        </div>

        <template v-for="row in upperBottomRows" :key="`upper-bottom-${row.key}`">
          <div class="sheet-row" :data-row-order="`upper-bottom:${row.key}`">
            <button v-if="row.kind === 'marker'" type="button" class="row-label marker-label"
              :title="`点击标记整行，按住 Shift 点击清除${row.label}`"
              @click="setRowMarkers(PERIODONTAL_UPPER_TEETH, row.side!, row.field as MarkerField, !$event.shiftKey)">{{
              row.label }}</button>
            <div v-else class="row-label">{{ row.label }}</div>
            <div class="quadrant-pair upper-pair">
              <div v-for="(quadrant, quadrantIndex) in quadrants(PERIODONTAL_UPPER_TEETH)" :key="quadrantIndex"
                class="quadrant-grid" :style="quadrantStyle(quadrant)">
                <div v-for="tooth in quadrant" :key="`${row.key}-${tooth}`" class="periodontal-cell"
                  :class="[`cell-${row.kind}`, { missing: entryFor(tooth).status === 'missing' }]">
                  <button v-if="row.kind === 'furcation' && isFurcationEligible(tooth)" type="button"
                    class="furcation-button" :class="`grade-${entryFor(tooth).furcation.oral}`"
                    :disabled="entryFor(tooth).status === 'missing' || entryFor(tooth).implant"
                    :aria-label="`牙位 ${tooth} ${row.label}`"
                    @click="cycleFurcation(tooth, 'oral')"><span></span></button>
                  <div v-else-if="row.kind === 'marker'" class="three-part marker-parts"><button
                      v-for="site in sitesFor(tooth, row.side!)" :key="site" type="button" class="marker-button"
                      :class="[{ active: entryFor(tooth).sites[site][row.field as MarkerField] }, `marker-${row.field}`]"
                      :disabled="entryFor(tooth).status === 'missing'"
                      :aria-label="`牙位 ${tooth} ${periodontalSiteShortLabel(tooth, site)} ${row.label}`"
                      @click="toggleSiteMarker(tooth, site, row.field as MarkerField)"><span></span></button></div>
                  <div v-else-if="row.kind === 'number'" class="three-part number-parts"><input
                      v-for="site in sitesFor(tooth, row.side!)" :key="site" class="measurement-input"
                      :class="{ 'pd-high': row.field === 'probingDepth' && entryFor(tooth).sites[site].probingDepth >= 5 }"
                      type="text" inputmode="numeric" :disabled="entryFor(tooth).status === 'missing'"
                      :value="entryFor(tooth).sites[site][row.field as NumberField]"
                      :title="periodontalSiteShortLabel(tooth, site)"
                      :aria-label="`牙位 ${tooth} ${periodontalSiteShortLabel(tooth, site)} ${row.label}`"
                      @input="updateSiteNumber(tooth, site, row.field as NumberField, eventNumber($event, row.field === 'gingivalMargin' ? -20 : 0, 20))"
                      @keydown.enter="focusNextMeasurement" /></div>
                  <div v-else-if="row.kind === 'attachment'" class="three-part attachment-parts"><output
                      v-for="site in sitesFor(tooth, row.side!)" :key="site"
                      :class="{ 'pd-high': attachmentValue(entryFor(tooth), site) >= 5 }">{{
                        attachmentValue(entryFor(tooth), site) }}</output></div>
                  <input v-else-if="row.kind === 'note'" class="measurement-input note-input" type="text"
                    :disabled="entryFor(tooth).status === 'missing'" :value="entryFor(tooth).note"
                    :aria-label="`牙位 ${tooth} 备注`" @input="setNote(tooth, ($event.target as HTMLInputElement).value)"
                    @keydown.enter="focusNextMeasurement" />
                </div>
              </div>
            </div>
          </div>
        </template>
      </section>

      <div class="summary-rule" data-periodontal-summary="true">
        <div class="summary-metrics">
          <span><i>平均探诊深度：</i><b>{{ summary.averageProbingDepth.toFixed(1) }} mm</b></span>
          <span><i>平均附着水平：</i><b>{{ summary.averageAttachmentLevel.toFixed(1) }} mm</b></span>
          <span><i>BOP:</i><b>{{ summary.bleedingPercentage.toFixed(0) }}%</b></span>
          <span><i>PI:</i><b>{{ summary.plaquePercentage.toFixed(0) }}%</b></span>
        </div>
      </div>

      <section class="jaw-section lower-jaw" aria-label="下颌牙周图">
        <template v-for="row in lowerTopRows" :key="`lower-top-${row.key}`">
          <div class="sheet-row" :data-row-order="`lower-top:${row.key}`">
            <button v-if="row.kind === 'marker'" type="button" class="row-label marker-label"
              :title="`点击标记整行，按住 Shift 点击清除${row.label}`"
              @click="setRowMarkers(PERIODONTAL_LOWER_TEETH, row.side!, row.field as MarkerField, !$event.shiftKey)">{{
              row.label }}</button>
            <div v-else class="row-label">{{ row.label }}</div>
            <div class="quadrant-pair lower-pair">
              <div v-for="(quadrant, quadrantIndex) in quadrants(PERIODONTAL_LOWER_TEETH)" :key="quadrantIndex"
                class="quadrant-grid" :style="quadrantStyle(quadrant)">
                <div v-for="tooth in quadrant" :key="`${row.key}-${tooth}`" class="periodontal-cell"
                  :class="[`cell-${row.kind}`, { missing: entryFor(tooth).status === 'missing' }]">
                  <button v-if="row.kind === 'furcation' && isFurcationEligible(tooth)" type="button"
                    class="furcation-button" :class="`grade-${entryFor(tooth).furcation.oral}`"
                    :disabled="entryFor(tooth).status === 'missing' || entryFor(tooth).implant"
                    :aria-label="`牙位 ${tooth} ${row.label}`"
                    @click="cycleFurcation(tooth, 'oral')"><span></span></button>
                  <div v-else-if="row.kind === 'marker'" class="three-part marker-parts"><button
                      v-for="site in sitesFor(tooth, row.side!)" :key="site" type="button" class="marker-button"
                      :class="[{ active: entryFor(tooth).sites[site][row.field as MarkerField] }, `marker-${row.field}`]"
                      :disabled="entryFor(tooth).status === 'missing'"
                      :aria-label="`牙位 ${tooth} ${periodontalSiteShortLabel(tooth, site)} ${row.label}`"
                      @click="toggleSiteMarker(tooth, site, row.field as MarkerField)"><span></span></button></div>
                  <div v-else-if="row.kind === 'number'" class="three-part number-parts"><input
                      v-for="site in sitesFor(tooth, row.side!)" :key="site" class="measurement-input"
                      :class="{ 'pd-high': row.field === 'probingDepth' && entryFor(tooth).sites[site].probingDepth >= 5 }"
                      type="text" inputmode="numeric" :disabled="entryFor(tooth).status === 'missing'"
                      :value="entryFor(tooth).sites[site][row.field as NumberField]"
                      :title="periodontalSiteShortLabel(tooth, site)"
                      :aria-label="`牙位 ${tooth} ${periodontalSiteShortLabel(tooth, site)} ${row.label}`"
                      @input="updateSiteNumber(tooth, site, row.field as NumberField, eventNumber($event, row.field === 'gingivalMargin' ? -20 : 0, 20))"
                      @keydown.enter="focusNextMeasurement" /></div>
                  <div v-else-if="row.kind === 'attachment'" class="three-part attachment-parts"><output
                      v-for="site in sitesFor(tooth, row.side!)" :key="site"
                      :class="{ 'pd-high': attachmentValue(entryFor(tooth), site) >= 5 }">{{
                        attachmentValue(entryFor(tooth), site) }}</output></div>
                  <input v-else-if="row.kind === 'note'" class="measurement-input note-input" type="text"
                    :disabled="entryFor(tooth).status === 'missing'" :value="entryFor(tooth).note"
                    :aria-label="`牙位 ${tooth} 备注`" @input="setNote(tooth, ($event.target as HTMLInputElement).value)"
                    @keydown.enter="focusNextMeasurement" />
                </div>
              </div>
            </div>
          </div>
        </template>

        <div class="sheet-row plot-row" data-row-order="lower:plots">
          <div class="row-label"></div>
          <div class="plot-stack">
            <PeriodontalArchPlot view="lower-oral" :teeth="PERIODONTAL_LOWER_TEETH" :entries="props.modelValue.teeth" />
            <PeriodontalArchPlot view="lower-facial" :teeth="PERIODONTAL_LOWER_TEETH"
              :entries="props.modelValue.teeth" />
          </div>
        </div>

        <template v-for="row in lowerBottomRows" :key="`lower-bottom-${row.key}`">
          <div class="sheet-row" :data-row-order="`lower-bottom:${row.key}`">
            <button v-if="row.kind === 'marker'" type="button" class="row-label marker-label"
              :title="`点击标记整行，按住 Shift 点击清除${row.label}`"
              @click="setRowMarkers(PERIODONTAL_LOWER_TEETH, row.side!, row.field as MarkerField, !$event.shiftKey)">{{
              row.label }}</button>
            <div v-else class="row-label">{{ row.label }}</div>
            <div class="quadrant-pair lower-pair">
              <div v-for="(quadrant, quadrantIndex) in quadrants(PERIODONTAL_LOWER_TEETH)" :key="quadrantIndex"
                class="quadrant-grid" :style="quadrantStyle(quadrant)">
                <div v-for="tooth in quadrant" :key="`${row.key}-${tooth}`" class="periodontal-cell"
                  :class="[`cell-${row.kind}`, { missing: entryFor(tooth).status === 'missing' }]">
                  <button v-if="row.kind === 'tooth'" type="button" class="tooth-number-button"
                    :class="{ missing: entryFor(tooth).status === 'missing' }" :title="`切换牙位 ${tooth} 缺失状态`"
                    @click="toggleToothStatus(tooth)"><span>{{ tooth }}</span></button>
                  <input v-else-if="row.kind === 'mobility'" class="measurement-input single-value" type="text"
                    inputmode="numeric" :disabled="entryFor(tooth).status === 'missing' || entryFor(tooth).implant"
                    :value="entryFor(tooth).mobility" :aria-label="`牙位 ${tooth} 松动度`"
                    @input="setMobility(tooth, eventNumber($event, 0, 3))" @keydown.enter="focusNextMeasurement" />
                  <button v-else-if="row.kind === 'implant'" type="button" class="implant-button"
                    :class="{ active: entryFor(tooth).implant }" :disabled="entryFor(tooth).status === 'missing'"
                    :aria-label="`牙位 ${tooth} 种植体`" :aria-pressed="entryFor(tooth).implant"
                    @click="toggleImplant(tooth)"><span></span></button>
                  <button v-else-if="row.kind === 'furcation' && isFurcationEligible(tooth)" type="button"
                    class="furcation-button" :class="`grade-${entryFor(tooth).furcation.facial}`"
                    :disabled="entryFor(tooth).status === 'missing' || entryFor(tooth).implant"
                    :aria-label="`牙位 ${tooth} ${row.label}`"
                    @click="cycleFurcation(tooth, 'facial')"><span></span></button>
                  <div v-else-if="row.kind === 'marker'" class="three-part marker-parts"><button
                      v-for="site in sitesFor(tooth, row.side!)" :key="site" type="button" class="marker-button"
                      :class="[{ active: entryFor(tooth).sites[site][row.field as MarkerField] }, `marker-${row.field}`]"
                      :disabled="entryFor(tooth).status === 'missing'"
                      :aria-label="`牙位 ${tooth} ${periodontalSiteShortLabel(tooth, site)} ${row.label}`"
                      @click="toggleSiteMarker(tooth, site, row.field as MarkerField)"><span></span></button></div>
                  <div v-else-if="row.kind === 'number'" class="three-part number-parts"><input
                      v-for="site in sitesFor(tooth, row.side!)" :key="site" class="measurement-input"
                      :class="{ 'pd-high': row.field === 'probingDepth' && entryFor(tooth).sites[site].probingDepth >= 5 }"
                      type="text" inputmode="numeric" :disabled="entryFor(tooth).status === 'missing'"
                      :value="entryFor(tooth).sites[site][row.field as NumberField]"
                      :title="periodontalSiteShortLabel(tooth, site)"
                      :aria-label="`牙位 ${tooth} ${periodontalSiteShortLabel(tooth, site)} ${row.label}`"
                      @input="updateSiteNumber(tooth, site, row.field as NumberField, eventNumber($event, row.field === 'gingivalMargin' ? -20 : 0, 20))"
                      @keydown.enter="focusNextMeasurement" /></div>
                  <div v-else-if="row.kind === 'attachment'" class="three-part attachment-parts"><output
                      v-for="site in sitesFor(tooth, row.side!)" :key="site"
                      :class="{ 'pd-high': attachmentValue(entryFor(tooth), site) >= 5 }">{{
                        attachmentValue(entryFor(tooth), site) }}</output></div>
                </div>
              </div>
            </div>
          </div>
        </template>
      </section>
    </div>
  </div>
</template>

<style scoped>
.periodontal-chart-editor {
  width: 100%;
  min-width: 0;
  overflow-x: auto;
  padding: 4px 0 18px;
  color: #101010;
  background: #fff;
}

.periodontal-sheet {
  width: 1100px;
  margin: 0 auto;
  font-family: Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif;
  user-select: none;
}

.sheet-row {
  display: grid;
  grid-template-columns: 130px max-content;
  justify-content: start;
  min-height: 20px;
}

.upper-jaw .sheet-row {
  padding-left: 32px;
  column-gap: 5px;
}

.lower-jaw .sheet-row {
  padding-left: 31px;
  column-gap: 8px;
}

.row-label {
  display: flex;
  height: 20px;
  box-sizing: border-box;
  align-items: center;
  justify-content: flex-end;
  padding: 2.4px 5px 2.4px 0;
  border: 0;
  color: #101010;
  background: transparent;
  font-family: 'Arial Narrow', Arial, sans-serif;
  font-size: 14px;
  font-weight: 400;
  line-height: 1;
  text-align: right;
  transform: scaleX(.85);
  transform-origin: right center;
}

button.row-label {
  cursor: pointer;
}

button.row-label:hover {
  background: #d3dfe7;
}

.quadrant-pair {
  display: flex;
  align-items: stretch;
}

.upper-pair {
  gap: 21px;
}

.lower-pair {
  gap: 11px;
}

.quadrant-grid {
  display: grid;
}

.periodontal-cell {
  display: flex;
  height: 20px;
  box-sizing: border-box;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  padding: 2.4px;
  border: .9px solid #101010;
  background: #fff;
}

.periodontal-cell.missing:not(.cell-tooth)>* {
  visibility: hidden;
}

.measurement-input,
.tooth-number-button,
.implant-button,
.furcation-button,
.marker-button {
  min-width: 0;
  border: 0;
  border-radius: 0;
  outline: 0;
  font: inherit;
}

.measurement-input {
  width: 100%;
  height: 18px;
  padding: 0;
  color: #101010;
  background: #fff;
  font-family: 'Arial Narrow', Arial, sans-serif;
  font-size: 14px;
  line-height: 18px;
  text-align: center;
}

.measurement-input:focus {
  background: #fff59d;
  border-radius: 2px;
}

.measurement-input:disabled {
  opacity: 1;
}

.measurement-input.pd-high,
.attachment-parts .pd-high {
  color: #f00;
}

.single-value {
  width: 100%;
}

.note-input {
  text-align: left;
}

.tooth-number-button {
  width: 100%;
  height: 100%;
  padding: 0;
  background: #fff;
  cursor: pointer;
}

.tooth-number-button span {
  display: flex;
  height: 14px;
  align-items: center;
  justify-content: center;
  background: #ececec;
  font-family: 'Arial Narrow', Arial, sans-serif;
  font-size: 14px;
  font-weight: 700;
  line-height: 14px;
}

.tooth-number-button.missing {
  opacity: .45;
}

.implant-button,
.furcation-button {
  display: flex;
  width: 100%;
  height: 100%;
  align-items: center;
  justify-content: center;
  padding: 0;
  background: #ececec;
  cursor: pointer;
}

.implant-button span {
  display: block;
  width: 20px;
  height: 100%;
  border-radius: 2px;
}

.implant-button.active span {
  background: #101010;
}

.furcation-button span {
  display: block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.furcation-button.grade-1 span {
  border: 2px solid #101010;
}

.furcation-button.grade-2 span {
  border: 2px solid #101010;
  background: linear-gradient(90deg, #101010 50%, transparent 50%);
}

.furcation-button.grade-3 span {
  background: #101010;
}

.furcation-button {
  height: 16px;
}

.three-part {
  display: grid;
  width: 100%;
  height: 18px;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1.5px;
}

.marker-parts {
  height: 100%;
}

.marker-button {
  display: flex;
  height: 100%;
  align-items: center;
  justify-content: center;
  padding: 0;
  background: #ececec;
  cursor: pointer;
}

.marker-button span {
  display: none;
  width: 80%;
  height: 100%;
  border-radius: 20% / 150%;
}

.marker-button.active span {
  display: block;
}

.marker-bleeding.active span {
  background: #f66;
}

.marker-plaque.active span {
  background: #09f;
}

.number-parts input {
  min-width: 0;
}

.attachment-parts output {
  display: flex;
  min-width: 0;
  height: 18px;
  align-items: center;
  justify-content: center;
  background: #f1f1f1;
  font-family: 'Arial Narrow', Arial, sans-serif;
  font-size: 14px;
  line-height: 18px;
}

.jaw-section .plot-row {
  min-height: 355px;
  box-sizing: border-box;
  padding-top: 15px;
  padding-right: 0;
  padding-bottom: 15px;
  padding-left: 31px;
  column-gap: 5px;
}

.plot-row>.row-label {
  height: 325px;
}

.plot-stack {
  display: flex;
  width: 787px;
  height: 325px;
  flex-direction: column;
}

.summary-rule {
  position: relative;
  display: flex;
  width: 789px;
  height: 4.5px;
  align-items: center;
  justify-content: center;
  margin: 18px 0 18px 166px;
  border-radius: 5px;
  background: #101010;
}

.summary-metrics {
  position: absolute;
  display: flex;
  width: 95%;
  height: 24px;
  box-sizing: border-box;
  align-items: center;
  justify-content: space-evenly;
  border: 2px solid #101010;
  background: #fff;
  font-size: 14px;
}

.summary-metrics span {
  display: flex;
  align-items: baseline;
  white-space: nowrap;
}

.summary-metrics i {
  margin-right: 5px;
  font-style: normal;
  font-weight: 400;
}

.summary-metrics b {
  font-weight: 700;
}

.chart-attribution {
  display: flex;
  width: 783px;
  justify-content: space-between;
  margin: 2px 0 0 169px;
  color: #333;
  font-family: Arial, sans-serif;
  font-size: 9px;
  font-weight: 300;
  letter-spacing: .5px;
}

@media (max-width: 900px) {
  .periodontal-sheet {
    margin-left: 0;
  }
}
</style>
