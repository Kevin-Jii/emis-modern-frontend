import {LitElement, css, html} from 'lit';
import {customElement, property} from 'lit/decorators.js';

export type EmisButtonVariant = 'primary' | 'secondary' | 'danger';

@customElement('emis-button')
export class EmisButton extends LitElement {
  static styles = css`
    :host {
      display: inline-block;
      font-family: Inter, ui-sans-serif, system-ui, sans-serif;
    }

    button {
      border: 0;
      border-radius: 6px;
      cursor: pointer;
      font: inherit;
      font-weight: 650;
      min-height: 38px;
      padding: 0 16px;
      transition: background-color 140ms ease, transform 140ms ease;
    }

    button:active:not(:disabled) {
      transform: translateY(1px);
    }

    button:disabled {
      cursor: not-allowed;
      opacity: 0.55;
    }

    .primary {
      background: #0f766e;
      color: #ffffff;
    }

    .secondary {
      background: #e2e8f0;
      color: #172033;
    }

    .danger {
      background: #b42318;
      color: #ffffff;
    }
  `;

  @property({reflect: true})
  variant: EmisButtonVariant = 'primary';

  @property({type: Boolean, reflect: true})
  disabled = false;

  private handleClick() {
    this.dispatchEvent(new CustomEvent('emis-click', {
      bubbles: true,
      composed: true,
      detail: {source: 'emis-button'}
    }));
  }

  render() {
    return html`
      <button class=${this.variant} ?disabled=${this.disabled} @click=${this.handleClick}>
        <slot></slot>
      </button>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-button': EmisButton;
  }
}
