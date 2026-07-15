import {LitElement, css, html} from 'lit';
import {customElement, property} from 'lit/decorators.js';
import type {DoubleBindData, LegacyOption} from './legacy-control.types.js';
import {optionLabel, optionValue, toValueArray, valueKey} from './legacy-control.types.js';

@customElement('emis-double-bind-checkbox')
export class EmisDoubleBindCheckbox extends LitElement {
  static styles = css`
    :host { display: block; color: #172033; font: 13px/1.45 Inter, ui-sans-serif, system-ui, sans-serif; }
    .group { display: flex; flex-wrap: wrap; gap: 8px 16px; }
    .item { display: inline-flex; align-items: flex-start; gap: 6px; min-height: 24px; cursor: pointer; }
    input[type='checkbox'] { margin: 3px 0 0; accent-color: #0f766e; }
    input[type='text'] { box-sizing: border-box; width: 104px; min-height: 28px; margin-left: 4px; border: 1px solid #cbd5e1; border-radius: 3px; padding: 0 7px; font: inherit; }
    input:disabled { cursor: not-allowed; }
    .item:has(input:disabled) { cursor: not-allowed; color: #94a3b8; }
  `;

  @property({attribute: false}) boxData: DoubleBindData = {};
  @property({attribute: false}) options: LegacyOption[] = [];
  @property({attribute: false}) inputValue: (string | number)[] = [];
  @property({attribute: 'disabled', type: Boolean}) disabled = false;

  private selectedValues(): (string | number)[] {
    return toValueArray(this.boxData?.wordArr ?? this.boxData?.wordvalue)
      .filter((value): value is string | number => typeof value === 'string' || typeof value === 'number');
  }

  private updateData(values: (string | number)[]) {
    const selected = new Set(values.map(valueKey));
    const labels = this.options.filter(option => selected.has(valueKey(optionValue(option)))).map(option => optionLabel(option));
    const next: DoubleBindData = {
      ...this.boxData,
      wordArr: values,
      wordvalue: values.join(','),
      valuename: labels.join(',')
    };
    this.boxData = next;
    this.dispatchEvent(new CustomEvent('emis-checkbox-change', {
      bubbles: true,
      composed: true,
      detail: {values, data: next}
    }));
  }

  private handleChange(event: Event) {
    const input = event.target as HTMLInputElement;
    const values = this.selectedValues().filter(value => valueKey(value) !== input.value);
    if (input.checked) values.push(input.value);
    this.updateData(values);
  }

  private handleInput(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.dispatchEvent(new CustomEvent('emis-input-des', {bubbles: true, composed: true, detail: {value}}));
  }

  render() {
    const selected = new Set(this.selectedValues().map(valueKey));
    return html`
      <div class="group" role="group">
        ${this.options.map(option => {
          const value = optionValue(option);
          return html`
            <label class="item">
              <input type="checkbox" value=${valueKey(value)} .checked=${selected.has(valueKey(value))} ?disabled=${this.disabled} @change=${this.handleChange} />
              <span>${optionLabel(option)}</span>
              ${option.extendtype === 'input' ? html`<input type="text" .value=${String(this.inputValue[0] ?? '')} ?disabled=${this.disabled} @input=${this.handleInput} />` : ''}
            </label>
          `;
        })}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-double-bind-checkbox': EmisDoubleBindCheckbox;
  }
}
