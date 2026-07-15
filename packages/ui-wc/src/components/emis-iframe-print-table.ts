import {LitElement, css, html} from 'lit';
import {customElement, property} from 'lit/decorators.js';
import type {PrintTableHead} from './legacy-control.types.js';

@customElement('emis-iframe-print-table')
export class EmisIframePrintTable extends LitElement {
  static styles = css`
    :host { display: block; width: 210mm; min-height: 297mm; color: #111; font: 12px/1.4 Arial, sans-serif; }
    table { width: 210mm; border-collapse: collapse; table-layout: fixed; }
    th, td { padding: 1mm; border: 1px solid #333; text-align: center; overflow-wrap: anywhere; }
    .title { border-left: 0; border-right: 0; font-size: 16px; }
  `;

  @property({attribute: 'title'}) title = '';
  @property({attribute: false}) tableData: Record<string, unknown>[] = [];
  @property({attribute: false}) tableHead: PrintTableHead[] = [];

  render() {
    return html`<table><thead><tr><th class="title" colspan=${this.tableHead.length + 1}>${this.title}</th></tr><tr><th>序号</th>${this.tableHead.map(head => html`<th style=${head.width ? `width:${head.width}` : ''}>${head.label}</th>`)}</tr></thead><tbody>${this.tableData.map((row, index) => html`<tr><td>${index + 1}</td>${this.tableHead.map(head => html`<td>${String(row[head.prop] ?? '')}</td>`)}</tr>`)}</tbody></table>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-iframe-print-table': EmisIframePrintTable;
  }
}
