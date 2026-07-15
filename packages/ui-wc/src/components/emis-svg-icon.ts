import {LitElement, css, html} from 'lit';
import {customElement, property} from 'lit/decorators.js';

@customElement('emis-svg-icon')
export class EmisSvgIcon extends LitElement {
  static styles = css`
    :host { display: inline-block; width: 1em; height: 1em; color: inherit; vertical-align: middle; }
    svg, .external { display: block; width: 100%; height: 100%; overflow: hidden; }
    svg { fill: currentColor; }
    .external { background: currentColor; -webkit-mask: var(--emis-icon-url) no-repeat 50% 50%; mask: var(--emis-icon-url) no-repeat 50% 50%; mask-size: contain; -webkit-mask-size: contain; }
  `;

  @property({attribute: 'icon-class'}) iconClass = '';
  @property({attribute: 'class-name'}) className = '';

  private isExternal() {
    return /^(https?:|data:|\/)/.test(this.iconClass);
  }

  render() {
    if (this.isExternal()) {
      return html`<span class="external ${this.className}" style=${`--emis-icon-url: url("${this.iconClass}")`} aria-hidden="true"></span>`;
    }
    return html`<svg class=${this.className} aria-hidden="true"><use href=${`#icon-${this.iconClass}`}></use></svg>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'emis-svg-icon': EmisSvgIcon;
  }
}
