import {LitElement, css, html} from 'lit';
import {customElement, property} from 'lit/decorators.js';
import type {FormField, FormOption, LegacyValue} from './legacy-control.types.js';
import {optionLabel, valueKey} from './legacy-control.types.js';

const optionValue = (option: FormOption) => option.infocode ?? option.value ?? option.label ?? '';

@customElement('emis-form-checkbox')
export class EmisFormCheckbox extends LitElement {
  static styles = css`
    :host { display: block; color: #172033; font: 13px/1.45 Inter, ui-sans-serif, system-ui, sans-serif; }
    .group { display: flex; flex-wrap: wrap; gap: 8px 16px; }
    label { display: inline-flex; align-items: flex-start; gap: 6px; min-height: 24px; cursor: pointer; }
    input { margin: 3px 0 0; accent-color: var(--emis-primary, #0c68d6); }
    input:disabled { cursor: not-allowed; }
    label:has(input:disabled) { cursor: not-allowed; color: #94a3b8; }
  `;

  @property({attribute: false}) multiData: Record<string, unknown> = {};
  @property({attribute: false}) boxData: FormField = {};
  @property({attribute: 'disabled', type: Boolean}) disabled = false;

  private values() {
    const key = this.boxData.key ?? '';
    const value = this.multiData[key];
    return value === null || value === undefined || value === '' ? [] : String(value).split(',').filter(Boolean);
  }

  private handleChange(event: Event) {
    const key = this.boxData.key ?? '';
    const input = event.target as HTMLInputElement;
    const values = this.values().filter(value => value !== input.value);
    if (input.checked) values.push(input.value);
    const data = {...this.multiData, [key]: values.join(',')};
    this.multiData = data;
    this.dispatchEvent(new CustomEvent('emis-form-checkbox-change', {bubbles: true, composed: true, detail: {values, data}}));
  }

  private handleKeydown(event: KeyboardEvent) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const inputs = [...(this.shadowRoot?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]') ?? [])];
    const index = inputs.indexOf(event.target as HTMLInputElement);
    if (index === inputs.length - 1) {
      this.dispatchEvent(new CustomEvent('emis-next-focus', {bubbles: true, composed: true}));
    } else if (index >= 0) {
      inputs[index + 1]?.focus();
    }
  }

  focusFirstBox() {
    this.shadowRoot?.querySelector<HTMLInputElement>('input')?.focus();
  }

  render() {
    const selected = new Set(this.values());
    return html`<div class="group" role="group" aria-label=${this.boxData.name ?? ''}>${(this.boxData.options ?? []).map(option => html`
      <label><input type="checkbox" value=${valueKey(optionValue(option))} .checked=${selected.has(valueKey(optionValue(option)))} ?disabled=${this.disabled} @change=${this.handleChange} @keydown=${this.handleKeydown} /><span>${optionLabel(option, option.info !== undefined ? 'info' : 'label')}</span></label>
    `)}</div>`;
  }
}

@customElement('emis-form-radio')
export class EmisFormRadio extends LitElement {
  static styles = css`
    :host { display: block; color: #172033; font: 13px/1.45 Inter, ui-sans-serif, system-ui, sans-serif; }
    .group { display: flex; flex-wrap: wrap; gap: 8px 16px; }
    label { display: inline-flex; align-items: flex-start; gap: 6px; min-height: 24px; cursor: pointer; }
    input { margin: 3px 0 0; accent-color: var(--emis-primary, #0c68d6); }
    input:disabled { cursor: not-allowed; }
    label:has(input:disabled) { cursor: not-allowed; color: #94a3b8; }
  `;

  @property({attribute: false}) singleData: Record<string, unknown> = {};
  @property({attribute: false}) radioData: FormField = {};
  @property({attribute: 'disabled', type: Boolean}) disabled = false;

  private handleChange(event: Event) {
    const key = this.radioData.key ?? '';
    const value = (event.target as HTMLInputElement).value;
    const data = {...this.singleData, [key]: value};
    this.singleData = data;
    this.dispatchEvent(new CustomEvent('emis-form-radio-change', {bubbles: true, composed: true, detail: {value, data}}));
  }

  render() {
    const key = this.radioData.key ?? '';
    const selected = valueKey(this.singleData[key] as LegacyValue);
    return html`<div class="group" role="radiogroup" aria-label=${this.radioData.name ?? ''}>${(this.radioData.options ?? []).map(option => {
      const value = optionValue(option);
      return html`<label><input type="radio" name=${`emis-form-radio-${key}`} value=${valueKey(value)} .checked=${selected === valueKey(value)} ?disabled=${this.disabled} @change=${this.handleChange} /><span>${optionLabel(option, option.info !== undefined ? 'info' : 'label')}</span></label>`;
    })}</div>`;
  }
}

@customElement('emis-aside-card')
export class EmisAsideCard extends LitElement {
  static styles = css`
    :host { display: block; color: #172033; font: 13px/1.45 Inter, ui-sans-serif, system-ui, sans-serif; }
    .card { border: 1px solid #dbe3ec; border-radius: 3px; background: #fff; }
    .header { padding: 8px 15px; border-bottom: 1px solid #eef2f7; font-weight: 650; }
    .body { padding: 8px 15px; }
    label { display: flex; align-items: flex-start; gap: 6px; padding: 5px 0; cursor: pointer; }
    input { margin: 3px 0 0; accent-color: var(--emis-primary, #0c68d6); }
    .explain { display: flex; align-items: center; gap: 7px; margin-top: 6px; }
    .explain input { box-sizing: border-box; min-height: 30px; flex: 1; margin: 0; border: 1px solid #cbd5e1; border-radius: 3px; padding: 0 7px; font: inherit; }
  `;

  @property({attribute: false}) radioData: Record<string, unknown> = {};
  @property({attribute: false}) cardData: FormField = {};
  @property({attribute: 'disabled', type: Boolean}) disabled = false;

  private handleRadio(event: Event) {
    const key = this.cardData.key ?? '';
    const value = (event.target as HTMLInputElement).value;
    const data = {...this.radioData, [key]: value};
    if (key === 'chkLvlCod') data.modLvlCod = '';
    this.radioData = data;
    this.dispatchEvent(new CustomEvent('emis-aside-card-change', {bubbles: true, composed: true, detail: {value, data}}));
  }

  private handleExplain(event: Event) {
    const key = this.cardData.explain?.key;
    if (!key) return;
    const data = {...this.radioData, [key]: (event.target as HTMLInputElement).value};
    this.radioData = data;
    this.dispatchEvent(new CustomEvent('emis-aside-card-change', {bubbles: true, composed: true, detail: {data}}));
  }

  render() {
    const key = this.cardData.key ?? '';
    const selected = valueKey(this.radioData[key] as LegacyValue);
    return html`<section class="card"><header class="header">${this.cardData.name ?? ''}</header><div class="body">
      ${(this.cardData.options ?? []).map(option => {
        const value = option.label ?? option.value ?? '';
        return html`<label><input type="radio" name=${`emis-aside-${key}`} value=${valueKey(value)} .checked=${selected === valueKey(value)} ?disabled=${this.disabled} @change=${this.handleRadio} /><span>${option.value ?? option.label ?? ''}</span></label>`;
      })}
      ${this.cardData.explain ? html`<label class="explain"><span>${this.cardData.explain.label ?? ''}</span><input .value=${String(this.radioData[this.cardData.explain.key ?? ''] ?? '')} ?disabled=${this.disabled} placeholder="请输入" @input=${this.handleExplain} /></label>` : ''}
    </div></section>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-form-checkbox': EmisFormCheckbox;
    'emis-form-radio': EmisFormRadio;
    'emis-aside-card': EmisAsideCard;
  }
}
