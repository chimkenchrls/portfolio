import type { Portfolio, ContactFields } from './types.ts';
import { mailtoLink, contactDraft, assistantEndpoint, contactProblems, emailSuggestion } from './core.ts';
import { $, $$, storage, el, must } from './dom.ts';

// Contact form — emails me through the Worker; falls back to the mail app
export const contactForm = (() => {
  const initDialog = (form: HTMLFormElement | null, enabled: boolean) => {
    // Contact in the footer and Get in touch on the closing panel both open it.
    const triggers = $$('.sidebar-contact, [data-contact]');
    const dialog = $<HTMLDialogElement>('.contact-dialog');
    if (!triggers.length || !dialog || typeof dialog.showModal !== 'function') return;
    const stage = must('.contact-dialog-body', dialog);
    const fallback = must('.contact-dialog-fallback', dialog);
    let placeholder: HTMLFormElement | null = null;
    let returnFocus: HTMLElement | null = null;
    let pressedOutside = false;
    const outside = (event: MouseEvent) => {
      const rect = dialog.getBoundingClientRect();
      return event.clientX < rect.left || event.clientX > rect.right
        || event.clientY < rect.top || event.clientY > rect.bottom;
    };
    const openFrom = (trigger: HTMLElement, event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (dialog.open) return;
      returnFocus = trigger;
      fallback.hidden = Boolean(form && enabled);
      if (form && enabled) {
        // Keep Home visually complete while the one live form is in the dialog.
        placeholder = form.cloneNode(true) as HTMLFormElement;
        placeholder.classList.add('contact-placeholder');
        placeholder.inert = true;
        placeholder.setAttribute('aria-hidden', 'true');
        const ids = new Map<string, string>();
        $$('[id]', placeholder).forEach((node) => {
          const old = node.id;
          node.id = `contact-placeholder-${old}`;
          ids.set(old, node.id);
        });
        $$('[for], [aria-describedby], [aria-labelledby], [aria-controls]', placeholder).forEach((node) => {
          ['for', 'aria-describedby', 'aria-labelledby', 'aria-controls'].forEach((attribute) => {
            if (!node.hasAttribute(attribute)) return;
            node.setAttribute(attribute, node.getAttribute(attribute)!.split(/\s+/).map((id) => ids.get(id) || id).join(' '));
          });
        });
        const values = $$<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input, textarea, select', form);
        $$<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input, textarea, select', placeholder).forEach((field, index) => { field.value = values[index].value; });
        form.before(placeholder);
        stage.append(form);
      }
      document.body.classList.add('contact-open');
      // The close button receives focus; fields wait for the visitor's choice.
      dialog.showModal();
    };
    triggers.forEach((trigger) => trigger.addEventListener('click', (event) => openFrom(trigger, event)));
    must('.contact-dialog-close', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key !== 'Tab') return;
      const focusable = $$('a[href], button, input, textarea, select, [tabindex]', dialog)
        .filter((node) => !node.matches(':disabled') && node.tabIndex >= 0 && node.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
    dialog.addEventListener('pointerdown', (event) => { pressedOutside = outside(event); });
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog && pressedOutside && outside(event)) dialog.close();
    });
    dialog.addEventListener('close', () => {
      if (placeholder && form) { placeholder.replaceWith(form); placeholder = null; }
      document.body.classList.remove('contact-open');
      dialog.removeAttribute('data-anchored');
      if (returnFocus && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
      returnFocus = null;
      pressedOutside = false;
    });
  };

  const init = (data: Portfolio) => {
    const form = $<HTMLFormElement>('.contact-form');
    const endpoint = assistantEndpoint(data && data.contact && data.contact.endpoint, window.location.href);
    initDialog(form, Boolean(endpoint));
    if (!form || !endpoint) return;
    const fields = { name: must<HTMLInputElement>('#contact-name', form), email: must<HTMLInputElement>('#contact-email', form), message: must<HTMLTextAreaElement>('#contact-message', form) };
    const lastName = $<HTMLInputElement>('#contact-last-name', form);
    const trap = $<HTMLInputElement>('#contact-website', form);
    const button = must<HTMLButtonElement>('.contact-send', form);
    const status = must('.contact-status', form);
    const owner = data.profile.email;
    form.hidden = false;
    let sending = false;

    // A half-written message survives closing the dialog, a page change or a reload, in this tab only.
    const DRAFT_KEY = 'contact-draft';
    const draftFields = { name: fields.name, lastName, email: fields.email, message: fields.message };
    const saved = contactDraft(storage.get('sessionStorage', DRAFT_KEY));
    if (saved) Object.entries(draftFields).forEach(([key, field]) => { if (field && !field.value) field.value = saved[key]; });
    form.addEventListener('input', () => storage.set('sessionStorage', DRAFT_KEY, JSON.stringify(
      Object.fromEntries(Object.entries(draftFields).map(([key, field]) => [key, field ? field.value : ''])),
    )));

    const values = () => ({
      name: [fields.name.value.trim(), lastName ? lastName.value.trim() : ''].filter(Boolean).join(' '),
      email: fields.email.value,
      message: fields.message.value,
    });
    const problemsFor = () => {
      const problems = contactProblems(values());
      if (!fields.name.value.trim()) problems.name = 'Please enter your first name.';
      return problems;
    };
    const mark = (problems: Partial<ContactFields>) => {
      (Object.entries(fields) as [keyof typeof fields, HTMLInputElement | HTMLTextAreaElement][]).forEach(([key, field]) => {
        const problem = problems[key] || '';
        must(`#contact-${key}-error`, form).textContent = problem;
        if (problem) field.setAttribute('aria-invalid', 'true');
        else field.removeAttribute('aria-invalid');
      });
    };
    // Once a field has been flagged, clear the flag as soon as it is put right.
    (Object.entries(fields) as [keyof typeof fields, HTMLInputElement | HTMLTextAreaElement][]).forEach(([key, field]) => {
      field.addEventListener('input', () => {
        if (field.getAttribute('aria-invalid') !== 'true' || problemsFor()[key]) return;
        field.removeAttribute('aria-invalid');
        must(`#contact-${key}-error`, form).textContent = '';
      });
    });
    if (lastName) lastName.addEventListener('input', () => {
      if (fields.name.getAttribute('aria-invalid') === 'true' && !problemsFor().name) {
        fields.name.removeAttribute('aria-invalid');
        must('#contact-name-error', form).textContent = '';
      }
    });
    // "Did you mean …@gmail.com?" under the email field; one click applies it.
    const suggest = must<HTMLButtonElement>('.contact-suggest', form);
    const offer = () => {
      const better = emailSuggestion(fields.email.value);
      suggest.hidden = !better;
      suggest.textContent = better ? `Did you mean ${better}?` : '';
      suggest.dataset.email = better || '';
    };
    fields.email.addEventListener('blur', offer);
    fields.email.addEventListener('input', () => { if (!suggest.hidden) offer(); });
    suggest.addEventListener('click', () => {
      fields.email.value = suggest.dataset.email ?? '';
      fields.email.dispatchEvent(new Event('input', { bubbles: true }));
      fields.email.focus();
    });
    const say = (text: string, link?: { label: string; href: string }) => {
      status.textContent = text;
      if (!link) return;
      const anchor = el('a', null, link.label);
      anchor.href = link.href;
      status.append(' ', anchor);
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (sending) return;
      const message = values();
      const problems = problemsFor();
      mark(problems);
      offer();
      const first = (Object.keys(fields) as (keyof typeof fields)[]).find((key) => problems[key]);
      if (first) { say(''); fields[first].focus(); return; }
      sending = true;
      button.disabled = true;
      button.textContent = 'Sending…';
      say('');
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 20000);
      try {
        const response = await fetch(endpoint, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit', signal: controller.signal,
          body: JSON.stringify({ name: message.name.trim(), email: message.email.trim(), message: message.message.trim(), website: trap ? trap.value : '' }),
        });
        const body = response.headers.get('content-type')?.includes('application/json') ? await response.json() : null;
        if (response.ok) {
          const replyTo = message.email.trim();
          form.reset();
          storage.set('sessionStorage', DRAFT_KEY, '');
          offer();
          say(`Sent. Thanks, I’ll reply to you at ${replyTo}.`);
        } else if (body && body.code === 'INVALID_EMAIL') {
          // The address cannot receive mail: say so at the field itself.
          mark({ email: body.error });
          fields.email.focus();
        } else if (response.status === 400 || response.status === 413) {
          // The Worker found something this page missed: show its wording.
          say((body && body.error) || 'Please check the form and try again.');
        } else {
          throw new Error('unavailable');
        }
      } catch {
        // Nothing they wrote is lost: the same message opens in their mail app.
        say('That didn’t go through.', { label: 'Send it from your mail app instead', href: mailtoLink(owner, `Portfolio message from ${message.name.trim()}`, message.message.trim()) });
      } finally {
        clearTimeout(timeout);
        sending = false;
        button.disabled = false;
        button.textContent = 'Send';
      }
    });
  };
  return { init };
})();
