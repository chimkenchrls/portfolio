import type { Portfolio, Turn } from './types.ts';
import { assistantEndpoint, assistantHistory, assistantTyped } from './core.ts';
import { motionQuery, prefersReducedMotion, $$, must } from './dom.ts';
import { phoneMenu } from './navigation.ts';

// The chat with CK: his speech bubble, the transcript and the Gemini connection.
// assistant.ts loads it on the first click on a [data-chat] button; CK himself
// (sprite, gaze, moods and pokes) stays in assistant.ts, reached through the host.

export type ChatHost = {
  config: NonNullable<Portfolio['assistant']>;
  email: string;
  dialog: HTMLDialogElement;
  launcher: HTMLElement;
  character: HTMLElement;
  setMood: (name: string) => void;
  syncMotion: VoidFunction;
  touch: VoidFunction; // the visitor did something: CK stays awake
  rest: VoidFunction; // the chat closed: CK faces front and idles again
};

// Wires the dialog once and returns its open function.
export const create = ({ config, email, dialog, launcher, character, setMood, syncMotion, touch, rest }: ChatHost) => {
  const form = must<HTMLFormElement>('.assistant-form', dialog);
  const input = must<HTMLTextAreaElement>('#assistant-input', dialog);
  const sendButton = must<HTMLButtonElement>('.assistant-send', dialog);
  const scene = must('.assistant-scene', dialog);
  const log = must('.assistant-log', dialog);
  const speech = must('.assistant-speech', dialog);
  const say = must('.assistant-say', dialog);
  const dots = must('.assistant-dots', dialog);
  const status = must('.assistant-status', dialog);
  const suggestions = must('.assistant-suggestions', dialog);
  const recovery = must('.assistant-recovery', dialog);
  const pointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
  let opener = launcher;
  let history: Turn[] = [];
  let busy = false;
  let lastQuestion: string | null = null;
  let controller: AbortController | null = null;
  let requestId = 0;
  let spoken = config.greeting; // the full text of the speech bubble
  let spokenIsReply = true; // errors are said, but never kept in the transcript
  let typing: {at:number;frame:number} | null = null;
  let greeted = false;

  must('#assistant-title', dialog).textContent = config.title;
  must('.assistant-speaker', dialog).textContent = config.name;
  must<HTMLAnchorElement>('.assistant-email', dialog).href = `mailto:${email}`;
  say.textContent = spoken;

  // Earlier turns scroll up above the speech bubble as a quieter transcript.
  const archive = (role: string, text: string) => {
    const item = document.createElement('div');
    item.className = `assistant-message${role === 'user' ? ' is-user' : ''}`;
    const label = document.createElement('span');
    label.className = role === 'user' ? 'visually-hidden' : 'assistant-message-label';
    label.textContent = role === 'user' ? 'You: ' : config.name;
    const content = document.createElement('span');
    content.textContent = text;
    item.append(label, content);
    log.append(item);
  };
  const toBottom = () => { scene.scrollTop = scene.scrollHeight; };
  const finishTyping = () => {
    if (!typing) return;
    cancelAnimationFrame(typing.frame);
    typing = null;
    say.textContent = spoken;
    say.classList.remove('is-typing');
    setMood('done');
    toBottom();
  };
  // CK says `text` in the bubble; `type` writes it out unless motion is off.
  const speak = (text: string, type = false) => {
    finishTyping();
    spoken = text;
    dots.hidden = true;
    say.hidden = false;
    if (!type || prefersReducedMotion()) {
      say.textContent = text;
      toBottom();
      return false;
    }
    const chars = Array.from(text);
    typing = { at: performance.now(), frame: 0 };
    say.classList.add('is-typing');
    const step = () => {
      if (!typing) return;
      const count = assistantTyped(chars.length, performance.now() - typing.at);
      const pinned = scene.scrollHeight - scene.scrollTop - scene.clientHeight < 48;
      say.textContent = chars.slice(0, count).join('');
      if (pinned) toBottom();
      if (count >= chars.length) finishTyping();
      else typing.frame = requestAnimationFrame(step);
    };
    step();
    return true;
  };

  const updateInput = () => {
    sendButton.disabled = busy || !input.value.trim();
    input.style.height = 'auto';
    input.style.height = `${Math.min(112, input.scrollHeight)}px`;
  };
  const setBusy = (value: boolean) => {
    busy = value;
    form.setAttribute('aria-busy', String(value));
    $$<HTMLButtonElement>('.assistant-suggestion', suggestions).forEach((button) => { button.disabled = value; });
    must<HTMLButtonElement>('.assistant-retry', dialog).disabled = value;
    updateInput();
  };
  const showError = (text: string) => {
    spokenIsReply = false;
    speak(text);
    status.textContent = text;
    recovery.hidden = false;
    setMood('error');
    toBottom();
  };
  const submit = async (question: string, retry = false) => {
    const text = String(question).trim();
    if (busy || !text || text.length > 2000) return;
    finishTyping();
    lastQuestion = text;
    if (!retry) {
      if (spokenIsReply) archive('assistant', spoken);
      archive('user', text);
      input.value = '';
    }
    suggestions.hidden = true;
    recovery.hidden = true;
    say.hidden = true;
    dots.hidden = false;
    status.textContent = 'Thinking…';
    setBusy(true);
    setMood('asked');
    toBottom();
    const id = ++requestId;
    controller = new AbortController();
    const timeout = window.setTimeout(() => controller && controller.abort(), 30000);
    try {
      const endpoint = assistantEndpoint(config.endpoint, window.location.href);
      if (!endpoint) throw new Error('unavailable');
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: assistantHistory(history, text) }),
        credentials: 'omit', signal: controller.signal,
      });
      const body = response.headers.get('content-type')?.includes('application/json') ? await response.json() : null;
      if (id !== requestId) return;
      if (!response.ok) {
        if (body && body.code === 'NOT_CONFIGURED') throw new Error('not-configured');
        if (response.status === 429) throw new Error('busy');
        throw new Error('unavailable');
      }
      if (!body || typeof body.reply !== 'string' || !body.reply.trim() || body.reply.length > 6000) throw new Error('unavailable');
      history = [...assistantHistory(history, text), { role: 'assistant', text: body.reply }];
      spokenIsReply = true;
      status.textContent = body.reply;
      setMood(speak(body.reply, true) ? 'talking' : 'done');
    } catch (caught) {
      const error = caught instanceof Error ? caught : new Error();
      if (id !== requestId) return;
      showError(error.name === 'AbortError' ? 'That took me too long. Try again?'
        : error.message === 'not-configured' ? 'My chat isn’t connected yet. You can still look around, or email me.'
        : error.message === 'busy' ? 'I’m getting a lot of questions right now. Try again in a minute.'
        : 'I couldn’t get that answer through. Try again, or email me.');
    } finally {
      clearTimeout(timeout);
      if (id === requestId) { controller = null; setBusy(false); }
    }
  };
  config.suggestions.forEach((question) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'assistant-suggestion';
    button.textContent = question;
    button.addEventListener('click', () => submit(question));
    suggestions.append(button);
  });
  form.addEventListener('submit', (event) => { event.preventDefault(); submit(input.value); });
  input.addEventListener('input', updateInput);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      form.requestSubmit();
    }
  });
  must<HTMLButtonElement>('.assistant-retry', dialog).addEventListener('click', () => { if (lastQuestion) submit(lastQuestion, true); });
  // A tap on the bubble skips the typing and shows the whole answer.
  speech.addEventListener('click', finishTyping);
  const fitViewport = () => {
    if (!dialog.open || !window.visualViewport) return;
    dialog.style.setProperty('--assistant-height', `${window.visualViewport.height}px`);
    // Phones: the sheet sits on the bottom of what is visible, so above the keyboard.
    dialog.style.setProperty('--assistant-bottom', `${Math.max(0, window.innerHeight - window.visualViewport.offsetTop - window.visualViewport.height)}px`);
    dialog.classList.toggle('is-compact', window.visualViewport.height < 540);
  };
  must('.assistant-close', dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  // Native dialog handles Escape and focus trapping; suppress page shortcuts.
  dialog.addEventListener('keydown', (event) => { touch(); event.stopPropagation(); });
  dialog.addEventListener('close', () => {
    finishTyping();
    if (controller) {
      requestId += 1;
      controller.abort();
      controller = null;
      setBusy(false);
      showError('I stopped that reply when you closed the chat. Ask again when you’re ready.');
    }
    document.body.classList.remove('assistant-open');
    rest();
    // The drawer closes when the chat opens, so its button may be out of reach.
    (opener.getClientRects().length ? opener : launcher).focus({ preventScroll: true });
  });
  character.addEventListener('click', () => { if (!busy && !typing) setMood('wink'); });
  motionQuery.addEventListener('change', finishTyping);
  window.visualViewport?.addEventListener('resize', fitViewport);
  window.visualViewport?.addEventListener('scroll', fitViewport);
  return (from: HTMLElement) => {
    if (dialog.open) return; // a second click while this file was loading
    opener = from;
    phoneMenu.close({ restoreFocus: false });
    document.body.classList.add('assistant-open');
    dialog.showModal();
    fitViewport();
    syncMotion();
    if (!greeted) {
      greeted = true;
      setMood(speak(config.greeting, true) ? 'talking' : 'hello');
    } else {
      setMood('hello');
    }
    toBottom();
    // Keep the phone keyboard closed until the visitor chooses to type.
    if (pointerQuery.matches) input.focus({ preventScroll: true });
  };
};
