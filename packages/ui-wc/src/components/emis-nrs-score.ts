import {LitElement, css, html} from 'lit';
import {customElement, property} from 'lit/decorators.js';
import type {LegacyOption, NrsOptionGroup} from './legacy-control.types.js';
import {optionLabel, valueKey} from './legacy-control.types.js';

export type NrsScoreMode = 'scale' | 'facial' | 'vrs' | 'vas' | 'ruler' | 'table';

@customElement('emis-nrs-score')
export class EmisNrsScore extends LitElement {
  static styles = css`
    :host { display: block; color: #172033; font: 13px/1.45 Inter, ui-sans-serif, system-ui, sans-serif; }
    .scale { display: flex; align-items: center; gap: 10px; max-width: 520px; }
    .scale input { flex: 1; accent-color: #0f766e; }
    .score { min-width: 34px; color: #0f766e; font-weight: 700; text-align: right; }
    .faces { display: flex; flex-wrap: wrap; gap: 6px; }
    .face { display: grid; width: 38px; height: 38px; place-items: center; border: 1px solid #cbd5e1; border-radius: 50%; background: #fff; color: #64748b; cursor: pointer; }
    .face:hover, .face.active { border-color: #0f766e; background: #f0fdfa; color: #0f766e; }
    .options { display: flex; flex-wrap: wrap; gap: 8px 16px; }
    label { display: inline-flex; align-items: flex-start; gap: 6px; cursor: pointer; }
    input[type='radio'] { margin: 3px 0 0; accent-color: #0f766e; }
    input:disabled { cursor: not-allowed; }
    label:has(input:disabled) { cursor: not-allowed; color: #94a3b8; }
    .groups { display: grid; gap: 10px; }
    fieldset { min-width: 0; margin: 0; border: 1px solid #dbe3ec; border-radius: 3px; padding: 8px 12px 10px; }
    legend { padding: 0 4px; color: #475569; font-weight: 650; }
    .total { margin-top: 8px; color: #0f766e; font-weight: 650; }
    .hint { margin-top: 10px; color: #64748b; }
  `;

  @property({attribute: false}) formData: Record<string, unknown> = {};
  @property({attribute: 'mode'}) mode: NrsScoreMode = 'scale';
  @property({attribute: false}) options: LegacyOption[] = [];
  @property({attribute: false}) groups: NrsOptionGroup[] = [];
  @property({attribute: 'max', type: Number}) max = 10;
  @property({attribute: 'disabled', type: Boolean}) disabled = false;

  private score() {
    const value = Number(this.formData.nrsSco ?? 0);
    return Number.isFinite(value) ? Math.min(this.max, Math.max(0, value)) : 0;
  }

  private scoreValue(option: LegacyOption) {
    const value = option.remark ?? option.score ?? option.value;
    const score = Number(value);
    return Number.isFinite(score) ? score : 0;
  }

  private updateFormData(patch: Record<string, unknown>) {
    this.formData = {...this.formData, ...patch};
    this.dispatchEvent(new CustomEvent('emis-nrs-change', {bubbles: true, composed: true, detail: {formData: this.formData, score: this.formData.nrsSco}}));
  }

  private handleScore(event: Event) {
    this.updateFormData({nrsSco: Number((event.target as HTMLInputElement).value)});
  }

  private handleOption(option: LegacyOption) {
    this.updateFormData({nrsSco: this.scoreValue(option)});
  }

  private selectedTableValues() {
    return String(this.formData.nrsXmbg ?? '').split(',');
  }

  private handleTableOption(groupIndex: number, option: LegacyOption) {
    const selected = this.selectedTableValues();
    selected[groupIndex] = String(this.scoreValue(option));
    const scores = selected.map(Number).filter(Number.isFinite);
    this.updateFormData({nrsSco: scores.reduce((total, value) => total + value, 0), nrsXmbg: selected.join(',')});
  }

  assignmentScore(serialized = '') {
    if (!serialized) {
      this.updateFormData({nrsSco: '', nrsXmbg: ''});
      return;
    }
    const values = serialized.split(',');
    const total = values.map(Number).filter(Number.isFinite).reduce((sum, value) => sum + value, 0);
    this.updateFormData({nrsSco: total, nrsXmbg: serialized});
  }

  private renderScale() {
    return html`<div class="scale"><input type="range" min="0" max=${this.max} step="1" .value=${String(this.score())} ?disabled=${this.disabled} @input=${this.handleScore} /><span class="score">${this.score()}分</span></div>`;
  }

  private renderFaces() {
    return html`<div class="faces" role="radiogroup" aria-label="疼痛等级">${Array.from({length: this.max + 1}, (_, value) => html`<button class=${`face ${value === this.score() ? 'active' : ''}`} type="button" ?disabled=${this.disabled} aria-pressed=${value === this.score()} @click=${() => this.updateFormData({nrsSco: value})}>${value}</button>`)}</div>`;
  }

  private renderRadioOptions() {
    const selected = valueKey(this.formData.nrsSco as string | number | boolean | null | undefined);
    return html`<div class="options" role="radiogroup">${this.options.map(option => html`<label><input type="radio" name="emis-nrs-option" .value=${String(this.scoreValue(option))} .checked=${selected === String(this.scoreValue(option))} ?disabled=${this.disabled} @change=${() => this.handleOption(option)} /><span>${optionLabel(option)}</span></label>`)}</div>`;
  }

  private renderGroups() {
    const selected = this.selectedTableValues();
    return html`<div class="groups">${this.groups.map((group, groupIndex) => html`<fieldset><legend>${group.label}</legend><div class="options" role="radiogroup">${group.options.map(option => {
      const score = String(this.scoreValue(option));
      return html`<label><input type="radio" name=${`emis-nrs-group-${groupIndex}`} .value=${score} .checked=${selected[groupIndex] === score} ?disabled=${this.disabled} @change=${() => this.handleTableOption(groupIndex, option)} /><span>${optionLabel(option)}</span></label>`;
    })}</div></fieldset>`)}</div><div class="total">总分：${this.score()}分</div>`;
  }

  render() {
    if (this.mode === 'facial') return this.renderFaces();
    if (this.mode === 'vrs') return this.renderRadioOptions();
    if (this.mode === 'table') return this.renderGroups();
    return html`${this.renderScale()}${this.mode === 'vas' ? html`<div class="hint">0-3 分：轻微疼痛；4-6 分：疼痛影响睡眠；7-10 分：较强烈疼痛。</div>` : ''}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-nrs-score': EmisNrsScore;
  }
}
