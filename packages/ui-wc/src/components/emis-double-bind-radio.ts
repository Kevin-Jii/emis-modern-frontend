import {LitElement, css, html} from 'lit';
import {customElement, property} from 'lit/decorators.js';
import type {DoubleBindData, LegacyOption} from './legacy-control.types.js';
import {optionLabel, optionValue, valueKey} from './legacy-control.types.js';

@customElement('emis-double-bind-radio')
export class EmisDoubleBindRadio extends LitElement {
  static styles = css`
    :host { display: block; color: #172033; font: 13px/1.45 Inter, ui-sans-serif, system-ui, sans-serif; }
    .group { display: flex; flex-wrap: wrap; gap: 8px 16px; }
    label { display: inline-flex; align-items: flex-start; gap: 6px; min-height: 24px; cursor: pointer; }
    input { margin: 3px 0 0; accent-color: #0f766e; }
    input:disabled { cursor: not-allowed; }
    label:has(input:disabled) { cursor: not-allowed; color: #94a3b8; }
    .remark { color: #64748b; }
    .option-slot { display: inline-block; }
  `;

  @property({attribute: false}) radioData: DoubleBindData = {};
  @property({attribute: false}) options: LegacyOption[] = [];
  @property({attribute: false}) inputValue: (string | number)[] = [];
  @property({attribute: 'disabled', type: Boolean}) disabled = false;

  private handleChange(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    const option = this.options.find(item => valueKey(optionValue(item)) === value);
    const next: DoubleBindData = {
      ...this.radioData,
      wordvalue: option ? optionValue(option) : value,
      valuename: option ? optionLabel(option) : ''
    };
    this.radioData = next;
    this.dispatchEvent(new CustomEvent('emis-radio-change', {
      bubbles: true,
      composed: true,
      detail: {value: next.wordvalue, data: next, option}
    }));
  }

  render() {
    const selected = valueKey(this.radioData?.wordvalue);
    return html`
      <div class="group" role="radiogroup">
        ${this.options.map(option => {
          const value = optionValue(option);
          const key = valueKey(value);
          return html`
            <label>
              <input type="radio" name="emis-radio" value=${key} .checked=${selected === key} ?disabled=${this.disabled} @change=${this.handleChange} />
              <span>${optionLabel(option)}${option.remark ? html`<br /><span class="remark">${option.remark}</span>` : ''}
                ${this.inputValue.map(item => valueKey(item) === key ? html`<span class="option-slot"><slot name=${`option-${key}`}></slot></span>` : '')}
              </span>
            </label>
          `;
        })}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-double-bind-radio': EmisDoubleBindRadio;
  }
}
