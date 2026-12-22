type Child = Node | string | null | false | undefined;
type Props = Record<string, string | number | boolean | ((event: Event) => void) | undefined>;

/** Builds an element. Strings always become text nodes, so nothing a visitor types can become HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (typeof value === 'function') el.addEventListener(name.slice(2), value);
    else if (value === true) el.setAttribute(name, '');
    else if (value !== false && value !== undefined) el.setAttribute(name, String(value));
  }
  for (const child of children) if (child || child === '') el.append(child);
  return el;
}

/** Trusted, constant SVG drawings only. */
export function svg(markup: string): SVGElement {
  const holder = document.createElement('template');
  holder.innerHTML = markup.trim();
  return holder.content.firstElementChild as SVGElement;
}

export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
