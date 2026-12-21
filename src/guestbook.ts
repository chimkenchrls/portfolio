import type { Portfolio, ContactFields, GuestEntry } from './types.ts';
import { assistantEndpoint, guestbookDraft, guestbookProblems, guestbookPage } from './core.ts';
import { root, $, el, must, storage } from './dom.ts';

// Guestbook — public notes, published only after the owner reviews them
export const guestbook = (() => {
  let started = false;
  const init = (data: Portfolio) => {
    if (started || !root.classList.contains('view-guestbook') || !data || !data.guestbook) return;
    const config = data.guestbook;
    const form = $<HTMLFormElement>('.guestbook-form');
    if (!form) return;
    started = true;
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
    const endpoint = assistantEndpoint(config.endpoint === null ? null : local ? './api/guestbook' : config.endpoint, window.location.href);
    const list = must('.guestbook-list');
    const state = must('.guestbook-state');
    const retry = must<HTMLButtonElement>('.guestbook-retry');
    const more = must<HTMLButtonElement>('.guestbook-more');
    const status = must('.guestbook-submit-status');
    const submit = must<HTMLButtonElement>('.contact-send', form);
    const fields = { name: must<HTMLInputElement>('#guestbook-name'), message: must<HTMLTextAreaElement>('#guestbook-message') };
    const seen = new Set<number>();
    let cursor: string | null = null;
    let loaded = false;
    let fetching = false;
    let sending = false;
    let submission: {key:string;id:string} | null = null;
    const DRAFT_KEY = 'guestbook-draft';
    const saved = guestbookDraft(storage.get('sessionStorage', DRAFT_KEY));
    if (saved) {
      fields.name.value ||= saved.name;
      fields.message.value ||= saved.message;
    }
    const values = () => ({ name: fields.name.value, message: fields.message.value });
    const request = async (url: string | URL, options = {}) => {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch(url, { ...options, credentials: 'omit', signal: controller.signal });
        const body = response.headers.get('content-type')?.includes('application/json') ? await response.json() : null;
        if (!response.ok) throw { status: response.status, body };
        return body;
      } finally { clearTimeout(timer); }
    };
    const entryEl = (entry: GuestEntry) => {
      const item = el('li', 'guestbook-entry');
      const head = el('div', 'guestbook-entry-head');
      const date = el('time', 'row-meta', new Date(entry.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }));
      date.dateTime = entry.createdAt;
      head.append(el('h3', null, entry.name), date);
      item.append(head, el('p', 'guestbook-message', entry.message));
      return item;
    };
    const load = async (before: string | null = null) => {
      if (fetching || !endpoint) return;
      fetching = true;
      list.setAttribute('aria-busy', 'true');
      state.textContent = config.loading;
      retry.hidden = true;
      more.disabled = true;
      try {
        const url = new URL(endpoint);
        if (before) url.searchParams.set('before', before);
        const page = guestbookPage(await request(url.href));
        if (!page) throw new Error('invalid response');
        if (!before) { list.replaceChildren(); seen.clear(); }
        let firstNew: HTMLElement | null = null;
        for (const entry of page.entries) {
          if (seen.has(entry.id)) continue;
          seen.add(entry.id);
          const item = entryEl(entry);
          if (!firstNew) firstNew = item;
          list.append(item);
        }
        cursor = page.nextCursor;
        must('.guestbook-total').textContent = String(page.total);
        state.textContent = page.total ? '' : config.empty;
        more.hidden = !cursor;
        form.hidden = false;
        loaded = true;
        if (before && firstNew) { firstNew.tabIndex = -1; firstNew.focus({ preventScroll: true }); }
      } catch {
        state.textContent = config.unavailable;
        retry.hidden = false;
      } finally {
        fetching = false;
        more.disabled = false;
        list.removeAttribute('aria-busy');
      }
    };
    const mark = (problems: Partial<ContactFields>) => (Object.entries(fields) as [keyof typeof fields, HTMLInputElement | HTMLTextAreaElement][]).forEach(([key, field]) => {
      must(`#guestbook-${key}-error`).textContent = problems[key] || '';
      if (problems[key]) field.setAttribute('aria-invalid', 'true');
      else field.removeAttribute('aria-invalid');
    });
    (Object.entries(fields) as [keyof typeof fields, HTMLInputElement | HTMLTextAreaElement][]).forEach(([key, field]) => field.addEventListener('input', () => {
      const draft = values();
      if (draft.name || draft.message) storage.set('sessionStorage', DRAFT_KEY, JSON.stringify(draft));
      else storage.remove('sessionStorage', DRAFT_KEY);
      if (field.getAttribute('aria-invalid') === 'true' && !guestbookProblems(draft)[key]) {
        field.removeAttribute('aria-invalid');
        must(`#guestbook-${key}-error`).textContent = '';
      }
    }));
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!endpoint || sending || !loaded) return;
      const draft = values();
      const note = { name: draft.name.trim(), message: draft.message.trim() };
      const problems = guestbookProblems(note);
      mark(problems);
      const first = (Object.keys(fields) as (keyof typeof fields)[]).find((key) => problems[key]);
      if (first) { status.textContent = ''; fields[first].focus(); return; }
      const key = JSON.stringify(note);
      if (!submission || submission.key !== key) {
        const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (value) => value.toString(16).padStart(2, '0')).join('');
        submission = { key, id };
      }
      sending = true;
      submit.disabled = true;
      submit.textContent = config.sending;
      status.textContent = '';
      try {
        const result = await request(endpoint, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...note, website: must<HTMLInputElement>('#guestbook-website').value, submissionId: submission.id }),
        });
        if (!result || result.ok !== true || result.pending !== true) throw new Error('invalid response');
        // Edits made while this request was in flight are still unsubmitted.
        if (fields.name.value === draft.name && fields.message.value === draft.message) {
          form.reset();
          storage.remove('sessionStorage', DRAFT_KEY);
        }
        submission = null;
        status.textContent = config.success;
      } catch (error) {
        const body = (error as { body?: { code?: string; error?: string } })?.body;
        const code = body?.code;
        const field = code === 'INVALID_NAME' ? 'name' : code === 'INVALID_MESSAGE' ? 'message' : null;
        if (field && typeof body?.error === 'string') { mark({ [field]: body.error }); fields[field].focus(); }
        status.textContent = config.failed;
      } finally {
        sending = false;
        submit.disabled = false;
        submit.textContent = config.submitLabel;
      }
    });
    retry.addEventListener('click', () => load(loaded ? cursor : null));
    more.addEventListener('click', () => load(cursor));
    if (endpoint) load();
    else state.textContent = config.unavailable;
  };
  return { init };
})();
