import {LitElement, css, html} from 'lit';
import {customElement, property} from 'lit/decorators.js';
import type {DoubleBindData, LegacyOption, LegacyValue} from './legacy-control.types.js';
import {optionLabel, optionValue, valueKey} from './legacy-control.types.js';

@customElement('emis-double-bind-select')
export class EmisDoubleBindSelect extends LitElement {
  static styles = css`
    :host { display: inline-block; min-width: 160px; color: #172033; font: 13px/1.4 Inter, ui-sans-serif, system-ui, sans-serif; }
    select { box-sizing: border-box; width: 100%; min-height: 32px; border: 1px solid #cbd5e1; border-radius: 3px; background: #fff; color: inherit; font: inherit; padding: 0 28px 0 9px; }
    select:focus { outline: 2px solid rgba(15, 118, 110, .25); outline-offset: 1px; border-color: #0f766e; }
    select:disabled { cursor: not-allowed; background: #f1f5f9; color: #94a3b8; }
  `;

  @property({attribute: false}) selectData: DoubleBindData = {};
  @property({attribute: false}) options: LegacyOption[] = [];
  @property({attribute: 'clearable', type: Boolean}) clearable = false;
  @property({attribute: 'disabled', type: Boolean}) disabled = false;
  @property({attribute: 'filterable', type: Boolean}) filterable = false;
  @property({attribute: 'placeholder'}) placeholder = '请输入';
  @property({attribute: 'label-field'}) labelField = 'info';
  @property({attribute: 'value-field'}) valueField = 'infocode';

  private handleChange(event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    const option = this.options.find(item => valueKey(optionValue(item, this.valueField)) === value);
    const next: DoubleBindData = {
      ...this.selectData,
      wordvalue: option ? optionValue(option, this.valueField) : '',
      valuename: option ? optionLabel(option, this.labelField) : ''
    };
    this.selectData = next;
    const detail = {value: next.wordvalue, data: next, option};
    this.dispatchEvent(new CustomEvent('emis-select-change', {bubbles: true, composed: true, detail}));
  }

  render() {
    const selected = valueKey(this.selectData?.wordvalue);
    return html`
      <select aria-label=${this.placeholder} .value=${selected} ?disabled=${this.disabled} @change=${this.handleChange}>
        <option value="" ?disabled=${!this.clearable && selected !== ''}>${this.placeholder}</option>
        ${this.options.map(option => {
          const value = optionValue(option, this.valueField);
          return html`<option value=${valueKey(value)}>${optionLabel(option, this.labelField)}</option>`;
        })}
      </select>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-double-bind-select': EmisDoubleBindSelect;
  }
}
