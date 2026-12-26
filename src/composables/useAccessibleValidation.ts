import { onMounted, onUnmounted, ref, type Ref } from 'vue';

type ValidatableElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

function isValidatable(target: EventTarget | null): target is ValidatableElement {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

/**
 * Bridges native CSS `:user-invalid` state to ARIA attributes (`aria-invalid` and
 * dynamic `aria-describedby` linking only while an error is visible) so screen readers
 * never announce premature errors on untouched required fields.
 */
export function useAccessibleValidation(formRef: Ref<HTMLFormElement | null>): {
  liveAnnouncement: Ref<string>;
} {
  const liveAnnouncement = ref('');
  let announceTimer: number | null = null;

  function linkError(el: ValidatableElement, shown: boolean): void {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const current = el.getAttribute('aria-describedby') ?? '';
    const ids = current.split(/\s+/).filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length > 0) {
      el.setAttribute('aria-describedby', ids.join(' '));
    } else {
      el.removeAttribute('aria-describedby');
    }
  }

  function scheduleAnnouncement(message: string): void {
    if (announceTimer !== null) {
      window.clearTimeout(announceTimer);
    }
    announceTimer = window.setTimeout(() => {
      liveAnnouncement.value = '';
      // Trigger a fresh mutation so assistive technologies re-announce identical errors.
      window.requestAnimationFrame(() => {
        liveAnnouncement.value = message;
      });
    }, 250);
  }

  function syncElement(el: ValidatableElement, announceOnInvalid: boolean): void {
    let invalid = false;
    try {
      invalid = el.matches(':user-invalid');
    } catch {
      invalid = !el.checkValidity() && el.value.length > 0;
    }

    el.setAttribute('aria-invalid', invalid ? 'true' : 'false');
    linkError(el, invalid);

    if (invalid && announceOnInvalid && el.dataset.error) {
      const errorEl = document.getElementById(el.dataset.error);
      const text = errorEl?.textContent?.trim();
      if (text) {
        scheduleAnnouncement(text);
      }
    }
  }

  function initializeFields(root: HTMLFormElement): void {
    const fields = root.querySelectorAll<ValidatableElement>('input, textarea, select');
    for (const el of fields) {
      if (!el.hasAttribute('aria-invalid')) {
        el.setAttribute('aria-invalid', 'false');
      }
    }
  }

  function handleBlur(event: FocusEvent): void {
    if (isValidatable(event.target)) {
      syncElement(event.target, true);
    }
  }

  function handleChange(event: Event): void {
    if (isValidatable(event.target)) {
      syncElement(event.target, true);
    }
  }

  function handleInput(event: Event): void {
    if (isValidatable(event.target)) {
      syncElement(event.target, false);
    }
  }

  function handleInvalid(event: Event): void {
    if (isValidatable(event.target)) {
      syncElement(event.target, true);
    }
  }

  onMounted(() => {
    const form = formRef.value;
    if (!form) return;
    initializeFields(form);
    form.addEventListener('blur', handleBlur, true);
    form.addEventListener('change', handleChange, true);
    form.addEventListener('input', handleInput, true);
    form.addEventListener('invalid', handleInvalid, true);
  });

  onUnmounted(() => {
    if (announceTimer !== null) {
      window.clearTimeout(announceTimer);
    }
    const form = formRef.value;
    if (!form) return;
    form.removeEventListener('blur', handleBlur, true);
    form.removeEventListener('change', handleChange, true);
    form.removeEventListener('input', handleInput, true);
    form.removeEventListener('invalid', handleInvalid, true);
  });

  return { liveAnnouncement };
}
