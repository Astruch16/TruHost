/** What POST /api/contact answers (server/contact.ts). */
type Answer = { ok: true } | { ok: false; message: string; errors?: Record<string, string> };

declare global {
  interface Window {
    turnstile?: { reset: () => void };
  }
}

const FAILED: Answer = {
  ok: false,
  message: "We couldn't send your request. Check your connection and try again.",
};

/** Sends the estimate form without leaving the page, and shows the outcome in place. */
export function enhanceEstimateForm() {
  const form = document.querySelector<HTMLFormElement>('#estimate-form')!;
  const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
  const failure = document.querySelector<HTMLElement>('#estimate-error')!;
  const success = document.querySelector<HTMLElement>('#estimate-success')!;
  const buttonText = button.textContent;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    showErrors(form, {});
    failure.hidden = true;
    button.disabled = true;
    button.textContent = 'Sending…';

    const answer = await send(form);

    button.disabled = false;
    button.textContent = buttonText;
    if (answer.ok) {
      form.hidden = true;
      success.hidden = false;
      success.focus();
      return;
    }
    failure.querySelector('[data-text]')!.textContent = answer.message;
    failure.hidden = false;
    showErrors(form, answer.errors ?? {});
    // Each Turnstile token works once, so a second try needs a new one.
    window.turnstile?.reset();
  });
}

async function send(form: HTMLFormElement): Promise<Answer> {
  try {
    const response = await fetch(form.action, {
      method: 'POST',
      headers: { accept: 'application/json' },
      body: new FormData(form),
    });
    return (await response.json()) as Answer;
  } catch {
    return FAILED;
  }
}

/** Puts each error under its field, clears the rest, and moves to the first field with one. */
function showErrors(form: HTMLFormElement, errors: Record<string, string>) {
  let first: HTMLElement | undefined;
  for (const slot of form.querySelectorAll<HTMLElement>('[data-error-for]')) {
    const name = slot.dataset.errorFor!;
    const message = errors[name];
    slot.textContent = message ?? '';
    slot.hidden = !message;
    for (const control of form.querySelectorAll<HTMLElement>(`[name="${name}"]`)) {
      if (message) {
        control.setAttribute('aria-invalid', 'true');
        first ??= control;
      } else {
        control.removeAttribute('aria-invalid');
      }
    }
  }
  first?.focus();
}
