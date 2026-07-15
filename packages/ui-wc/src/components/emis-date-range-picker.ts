import {LitElement, css, html} from 'lit';
import {customElement, property} from 'lit/decorators.js';
import type {DateRangeValue} from './legacy-control.types.js';

@customElement('emis-date-range-picker')
export class EmisDateRangePicker extends LitElement {
  static styles = css`
    :host { display: inline-flex; color: #172033; font: 13px/1.4 Inter, ui-sans-serif, system-ui, sans-serif; }
    .range { display: inline-flex; align-items: center; gap: 6px; }
    input { box-sizing: border-box; min-height: 32px; width: 132px; border: 1px solid #cbd5e1; border-radius: 3px; padding: 0 8px; color: inherit; font: inherit; }
    input:focus { outline: 2px solid rgba(15, 118, 110, .25); outline-offset: 1px; border-color: #0f766e; }
    .separator { color: #64748b; }
  `;

  @property({attribute: false}) date: DateRangeValue = {start: '', end: ''};
  @property({attribute: false}) pickerOptions: Record<string, unknown> = {};
  @property({attribute: 'disabled', type: Boolean}) disabled = false;

  private updateDate(part: 'start' | 'end', event: Event) {
    const value = (event.target as HTMLInputElement).value;
    const next = {...this.date, [part]: value};
    this.date = next;
    this.dispatchEvent(new CustomEvent('emis-date-change', {bubbles: true, composed: true, detail: {date: next}}));
  }

  render() {
    const min = typeof this.pickerOptions.minDate === 'string' ? this.pickerOptions.minDate : undefined;
    const max = typeof this.pickerOptions.maxDate === 'string' ? this.pickerOptions.maxDate : undefined;
    return html`
      <div class="range" role="group" aria-label="日期范围">
        <input type="date" .value=${this.date.start} min=${min ?? ''} max=${max ?? ''} ?disabled=${this.disabled} aria-label="开始日期" @change=${(event: Event) => this.updateDate('start', event)} />
        <span class="separator">-</span>
        <input type="date" .value=${this.date.end} min=${min ?? ''} max=${max ?? ''} ?disabled=${this.disabled} aria-label="结束日期" @change=${(event: Event) => this.updateDate('end', event)} />
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-date-range-picker': EmisDateRangePicker;
  }
}
