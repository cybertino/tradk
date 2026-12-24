/** Runs an action instead of sending the form. */
export function submit(
  form: HTMLFormElement,
  action: () => Promise<void>,
): void {
  form.onsubmit = (event) => {
    event.preventDefault();
    void action();
  };
}

/** Marks the button of a `.toggle` whose `data-value` is chosen. */
export function toggle(buttons: HTMLElement, chosen: string): void {
  for (const button of buttons.querySelectorAll('button')) {
    const open = button.dataset.value === chosen;

    button.classList.toggle('open', open);
    button.setAttribute('aria-pressed', String(open));
  }
}
