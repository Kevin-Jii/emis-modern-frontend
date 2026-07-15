import {customElement} from 'lit/decorators.js';
import {EmisInputSearch} from './emis-input-search.js';

@customElement('emis-quick-search-table-list')
export class EmisQuickSearchTableList extends EmisInputSearch {
  saveTableData(data: Record<string, unknown>[]) {
    this.setItems(data);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-quick-search-table-list': EmisQuickSearchTableList;
  }
}
