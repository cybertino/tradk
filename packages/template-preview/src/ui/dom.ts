type Child = Node | string | null | undefined | false;

/** Creates an element: `h('button', { onclick: save }, 'Save')`. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = Object.assign(document.createElement(tag), props);

  element.append(...children.filter((child) => isShown(child)));

  return element;
}

function isShown(child: Child): child is Node | string {
  return child !== null && child !== undefined && child !== false;
}

export function byId<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}
