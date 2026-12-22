import { $ } from './dom.ts';
import { chatReplay } from './chat-replay.ts';
import { render } from './render.ts';
import { theme, phoneMenu, nav } from './navigation.ts';
import { game } from './game.ts';
import { keyboard, clipboard, reveal, labelDecode } from './controls.ts';
import { posterChrome } from './home.ts';
import { githubGraph } from './github.ts';
import { terminal } from './terminal.ts';
import { shotViewer } from './viewer.ts';
import { portfolioAssistant } from './assistant.ts';
import { chimkenArt, nightSky } from './effects.ts';
import { panelStack, siteFooter, posterIntro } from './layout.ts';
import { notchRoll, clickBurst } from './interactions.ts';
import { contactForm } from './contact.ts';
import { guestbook } from './guestbook.ts';
import { navigation, scrollAids } from './router.ts';

declare const PORTFOLIO_DATA: typeof import('../assets/data.js');

// Boot

// Apply the Google Fonts stylesheet loaded as media="print" in index.html without blocking paint.
const fonts = document.querySelector<HTMLLinkElement>('link[data-fonts]');
if (fonts?.sheet) fonts.media = 'all';
else fonts?.addEventListener('load', () => { fonts.media = 'all'; }, { once: true });

const init = () => {
  const data = typeof PORTFOLIO_DATA !== 'undefined' ? PORTFOLIO_DATA : null;
  render.init(data);
  theme.init();
  if (!data) return;
  phoneMenu.init();
  nav.init();
  game.init(data);
  keyboard.init();
  clipboard.init();
  reveal.init();
  labelDecode.init();
  githubGraph.init(data);
  terminal.init(data);
  shotViewer.init();
  chatReplay.init();
  portfolioAssistant.init(data);
  chimkenArt.init();
  nightSky.init();
  posterIntro.init(posterChrome());
  panelStack.init(data);
  notchRoll.init();
  clickBurst.init();
  contactForm.init(data);
  guestbook.init(data);
  scrollAids.init();
  navigation.init(data);
  siteFooter.init();
  const year = $('.footer-year');
  if (year) year.textContent = String(new Date().getFullYear());
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
