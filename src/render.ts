type ScreenShot = { kind: string; src: string; caption: string };
import type { Portfolio, Project, Study, Chat, DiagramNode, Diagram } from './types.ts';
import { postDate, CERTIFICATE_PHOTO_PATH, projectShots, caseScreens, chatScript, safeLocalVideo, safeUrl, safeResume, profileLink, joinParts, safeDemo, stackUses, projectSlug, projectLink, casePreview, caseSlug, nextProject, validateData } from './core.ts';
import { root, $, $$, el, stackIconEl, externalLink, must } from './dom.ts';
import { photoDeck } from './photos.ts';
import { chatReplay } from './chat-replay.ts';

// Render — builds list sections from PORTFOLIO_DATA

export const render = (() => {
  const canonical = must<HTMLLinkElement>('link[rel="canonical"]');
  const site = new URL('./', canonical.href).href;
  // A cold case page carries the original values for the trip back Home.
  const tags = $$<HTMLMetaElement>('meta[property^="og:"], meta[name="description"], meta[name="twitter:card"]').map(tag => ({
    tag, key: tag.getAttribute('property') || tag.name, home: tag.dataset.default ?? tag.content,
  }));
  const variants = new Map<HTMLElement, { mode: string; cache: Map<string, ChildNode[]> }>();
  const pendingEl = (tag: keyof HTMLElementTagNameMap, text: string) => el(tag, 'pending', text);

  const rowHead = (title: string, meta: string, current: boolean) => {
    const head = el('div', 'row-head');
    const titleEl = el('p', 'row-title');
    if (current) {
      const dot = el('span', 'live-dot');
      dot.title = 'current';
      titleEl.append(dot);
    }
    titleEl.append(document.createTextNode(joinParts([title])));
    head.append(titleEl, el('span', 'row-meta', meta));
    return head;
  };

  const rowBullets = (li: HTMLElement, item: {bullets?:string[]}) => {
    const bullets = (item.bullets || []).filter(Boolean);
    if (!bullets.length) return;
    const ul = el('ul', 'row-bullets');
    bullets.forEach((text) => ul.append(el('li', null, text)));
    li.append(ul);
  };

  const experience = ({ experience: items = [] }: Portfolio) => items.map((item) => {
    const li = el('li');
    li.append(rowHead(item.title, item.dates, item.current), el('p', 'row-sub', item.org));
    rowBullets(li, item);
    return li;
  });

  const education = ({ education: items = [] }: Portfolio) => items.map((item) => {
    const li = el('li');
    li.append(rowHead(item.school, item.dates, item.current), el('p', 'row-sub', item.degree));
    rowBullets(li, item);
    const courses = (item.coursework || []).filter(Boolean);
    if (courses.length) {
      const list = el('ul', 'tags coursework');
      list.setAttribute('aria-label', 'Relevant coursework');
      courses.forEach((course) => list.append(el('li', 'tag', course)));
      li.append(el('p', 'coursework-label', 'Relevant coursework'), list);
    }
    return li;
  });

  // The Stack page: every tool on its own line with the projects that use it,
  // each linking to that project's card. Home keeps the short version below.
  const stackSheet = ({ stack: groups = [], projects: all = [] }: Portfolio) => {
    const tools = groups.reduce((sum, group) => sum + (group.items || []).length, 0);
    const intro = el('p', 'stack-summary', `${tools} tools across ${groups.length} areas. The ones I have shipped with link to the projects that use them.`);
    return [intro, ...groups.map((group) => {
      const items = group.items || [];
      const box = el('section', 'stack-sheet');
      const title = el('h2', 'stack-sheet-title', group.category);
      title.append(el('span', 'stack-sheet-count', String(items.length).padStart(2, '0')));
      const list = el('ul', 'stack-sheet-list');
      items.forEach((item) => {
        const li = el('li', 'stack-sheet-item');
        if (item.icon) li.append(stackIconEl(item.icon, item.color));
        li.append(el('span', 'stack-sheet-name', item.name));
        const used = el('span', 'stack-sheet-used');
        stackUses(item.name, all).forEach((name) => {
          const link = el('a', 'text-link', name);
          link.href = `./?view=projects#${projectSlug(name)}`;
          used.append(link);
        });
        if (used.childElementCount) li.append(used);
        list.append(li);
      });
      box.append(title, list);
      return box;
    })];
  };
  const stack = (data: Portfolio) => (root.classList.contains('view-stack') ? stackSheet(data) : stackHome(data));
  const stackHome = ({ stack: groups = [] }: Portfolio) => groups.map((group) => {
    const box = el('div', 'stack-group');
    const list = el('ul', 'stack-items');
    (group.items || []).forEach((item) => {
      const li = el('li', 'stack-item');
      if (item.icon) li.append(stackIconEl(item.icon, item.color));
      li.append(el('span', null, item.name));
      list.append(li);
    });
    box.append(el('h3', 'stack-group-title', group.category), list);
    return box;
  });

  // Screenshots as a device pair: a browser frame with a phone overlapping its
  // corner. Each frame is a button that opens the shot larger (see shotViewer).
  const deviceFrames = (shots: ReturnType<typeof projectShots>) => {
    const media = el('div', `project-media${shots.length === 1 ? ` only-${shots[0].kind}` : ''}`);
    shots.forEach((shot) => {
      const frame = el('button', `device device-${shot.kind}`);
      frame.type = 'button';
      frame.dataset.shot = shot.src;
      frame.dataset.shotLabel = shot.label;
      frame.setAttribute('aria-label', `Enlarge screenshot: ${shot.label}`);
      if (shot.kind === 'desktop') {
        const bar = el('span', 'device-bar');
        bar.setAttribute('aria-hidden', 'true');
        bar.append(el('span'), el('span'), el('span'));
        frame.append(bar);
      }
      const img = el('img');
      img.src = shot.src;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.draggable = false;
      frame.append(img);
      media.append(frame);
    });
    return media;
  };

  // Pipelines are ordered instructions. Architecture diagrams remain a single labelled image.
  const diagramEl = (diagram: Diagram) => {
    const nodeEl = (node: DiagramNode, extra = '') => {
      const box = el('div', `diagram-node${extra}`);
      box.append(el('strong', null, node.name));
      if (node.note) box.append(el('span', null, node.note));
      return box;
    };
    const wrap = el('div', 'diagram');
    if (diagram.oneWay) {
      wrap.classList.add('is-pipeline');
      const steps = el('ol', 'diagram-flow');
      steps.setAttribute('role', 'list'); // Keep list semantics in Safari with list-style: none.
      steps.setAttribute('aria-label', 'Deployment pipeline');
      diagram.flow.forEach((node, i) => {
        const step = el('li');
        if (i) {
          const arrow = el('span', 'diagram-arrow', '↓');
          arrow.setAttribute('aria-hidden', 'true');
          step.append(arrow);
        }
        step.append(nodeEl(node));
        steps.append(step);
      });
      wrap.append(steps);
      return wrap;
    }
    wrap.setAttribute('role', 'img');
    const names = diagram.flow.map((node) => node.name).join(' to ');
    wrap.setAttribute('aria-label', `Architecture: ${names}${diagram.store ? `; data stored in ${diagram.store.name}` : ''}`);
    const flow = el('div', 'diagram-flow');
    diagram.flow.forEach((node, i) => {
      if (i) flow.append(el('span', 'diagram-arrow', '⇄'));
      flow.append(nodeEl(node));
    });
    wrap.append(flow);
    if (diagram.store && diagram.store.name) {
      const store = el('div', 'diagram-store');
      store.append(el('span', 'diagram-arrow', '⇅'), nodeEl(diagram.store, ' is-store'));
      wrap.append(store);
    }
    [...wrap.children].forEach((child) => child.setAttribute('aria-hidden', 'true'));
    return wrap;
  };

  // The chat window shell; chatReplay (below) plays the conversation into it.
  const chatWindow = (chat: Chat) => {
    const media = el('div', 'project-media is-chat');
    const box = el('div', 'chat');
    const bar = el('div', 'chat-bar');
    const toggle = el('button', 'chat-toggle', 'pause');
    toggle.type = 'button';
    bar.append(el('span', 'chat-title', chat.bot), el('span', 'chat-scene'), toggle);
    const log = el('div', 'chat-log');
    log.setAttribute('role', 'log');
    log.setAttribute('aria-live', 'off');
    log.setAttribute('aria-label', `Replay of a real conversation with ${chat.bot}`);
    log.tabIndex = 0;
    box.append(bar, log);
    media.append(box);
    chatReplay.register(box, chat);
    return media;
  };

  // The case study: up to four parts, each a heading and its paragraphs.
  const caseStudyEl = (study: Study) => {
    const box = el('div', 'case');
    ([['problem', 'The problem'], ['built', 'What I built'], ['ships', 'How it ships'], ['learned', 'What went wrong, and what changed']] as const).forEach(([key, heading]) => {
      if (typeof study[key] !== 'string' || !study[key].trim()) return;
      const part = el('section', 'case-part');
      const title = el('h2', 'case-title', heading);
      if (key === 'ships') {
        title.id = 'how-it-ships';
        title.tabIndex = -1;
      }
      part.append(title);
      study[key].split(/\n\s*\n/).forEach((text) => part.append(el('p', null, text.trim())));
      if (key === 'ships' && study.pipeline && Array.isArray(study.pipeline.flow) && study.pipeline.flow.length) part.append(diagramEl(study.pipeline));
      box.append(part);
      if (key === 'built') { const screens = screensEl(caseScreens(study), study.screensNote); if (screens) box.append(screens); }
    });
    return box;
  };
  // The case study's screens: desktop shots two to a row, phone shots in a row of their own, each
  // a captioned frame that opens larger in the shot viewer.
  const screensEl = (screens: ScreenShot[], note: string | null | undefined) => {
    if (!screens.length) return null;
    const part = el('section', 'case-part case-screens');
    part.append(el('h2', 'case-title', 'Screens'));
    (['desktop', 'mobile'] as const).forEach((kind) => {
      const these = screens.filter((screen) => screen.kind === kind);
      if (!these.length) return;
      const grid = el('div', `screens-grid screens-${kind}`);
      these.forEach((screen) => {
        const figure = el('figure', 'screen');
        const frame = deviceFrames([{ kind, src: screen.src, label: screen.caption }]).firstChild!;
        figure.append(frame, el('figcaption', null, screen.caption));
        grid.append(figure);
      });
      part.append(grid);
    });
    if (typeof note === 'string' && note.trim()) part.append(el('p', 'screens-note', note));
    return part;
  };
  // The gallery owns Home. The other views render the full cards or a case study.
  const projects = ({ projects: items = [], stack = [], projectsPage }: Portfolio) => {
    if (root.classList.contains('view-case')) {
      const wanted = `project-${caseSlug(window.location)}`;
      const one = items.find((project) => project.caseStudy && projectSlug(project.title) === wanted);
      if (one) return [caseArticle(one, stack, nextProject(items, one), projectsPage.copyLabel)];
      // An unknown ?p= is the Projects page.
      root.classList.replace('view-case', 'view-projects');
    }
    if (root.classList.contains('view-projects')) return items.map(project => projectCard(project, projectsPage.caseLabel));
    return [];
  };
  // A project's screenshots or replayed chat, whichever it has.
  const projectMedia = (project: Project) => {
    const shots = projectShots(project);
    if (shots.length) return deviceFrames(shots);
    return project.chat && chatScript(project.chat.scenes).length ? chatWindow(project.chat) : null;
  };
  // The project's tags sorted under the Stack areas they belong to; the rest under "Also".
  const builtWith = (project: Project, stack: Portfolio['stack']) => {
    const rows = new Map<string, string[]>();
    (project.tags || []).filter(Boolean).forEach((tag) => {
      const area = stack.find((group) => (group.items || []).some((item) => stackUses(item.name, [{ title: tag, tags: [tag] }]).length));
      const label = area ? area.category : 'Also';
      rows.set(label, [...(rows.get(label) || []), tag]);
    });
    const part = el('section', 'case-part');
    part.append(el('h2', 'case-title', 'Built with'));
    const list = el('dl', 'case-built');
    [...rows].sort(([a], [b]) => Number(a === 'Also') - Number(b === 'Also')).forEach(([label, tags]) => {
      const row = el('div', 'case-built-row');
      row.append(el('dt', null, label), el('dd', null, tags.join(', ')));
      list.append(row);
    });
    part.append(list);
    return rows.size ? part : null;
  };
  // A case study page: a plain article on the page, no card.
  const caseArticle = (project: Project, stack: Portfolio['stack'], next: Project | null, copyLabel: string) => {
    const li = el('li', 'case-page');
    const back = el('a', 'case-back', '← All projects');
    back.href = './?view=projects';
    li.append(back, el('h1', 'case-name', project.title));
    if (project.description) li.append(el('p', 'case-lede', project.description));

    const strip = el('div', 'case-meta');
    const who = el('p', 'case-who');
    if (project.role) who.append(el('strong', null, project.role));
    who.append(el('span', 'badge', project.meta));
    strip.append(who);
    const study = caseStudyEl(project.caseStudy);
    const shipping = $('#how-it-ships', study);
    const links = project.links || {};
    const source = safeUrl(links.source);
    const live = safeUrl(links.live);
    const row = el('p', 'project-links');
    if (shipping) {
      const jump = el('a', 'text-link case-jump', shipping.textContent);
      jump.href = `#${shipping.id}`;
      const arrow = el('span', null, ' ↓');
      arrow.setAttribute('aria-hidden', 'true');
      jump.append(arrow);
      row.append(jump);
    }
    if (live) row.append(externalLink(live, 'Live ↗'));
    if (source) row.append(externalLink(source, 'Source ↗'));
    const copy = el('button', 'text-link case-copy');
    copy.type = 'button';
    copy.dataset.copy = new URL(projectLink(project), site).href;
    const label = el('span', null, copyLabel);
    label.dataset.copyLabel = '';
    copy.append(label);
    row.append(copy);
    strip.append(row);
    li.append(strip);

    if (safeDemo(project.demo)) {
      const demo = project.demo;
      const section = el('section', 'project-demo');
      section.id = 'demo';
      const heading = el('h2', 'history-title', demo.title);
      heading.id = 'demo-heading';
      section.setAttribute('aria-labelledby', heading.id);
      const video = el('video', 'demo-video');
      video.controls = false;
      video.playsInline = true;
      video.preload = 'metadata';
      video.poster = demo.poster;
      video.width = 1280;
      video.height = 800;
      video.setAttribute('aria-describedby', 'demo-summary');
      const source = el('source');
      source.src = demo.src;
      source.type = demo.src.endsWith('.webm') ? 'video/webm' : 'video/mp4';
      const captions = el('track');
      captions.kind = 'captions';
      captions.srclang = 'en';
      captions.label = 'English';
      captions.src = demo.captions;
      video.append(source, captions);
      const player = el('div', 'demo-player');
      const play = el('button', 'demo-play', demo.playLabel || demo.title);
      play.type = 'button';
      play.setAttribute('aria-label', `${demo.playLabel || demo.title}: ${demo.title}`);
      play.addEventListener('click', async () => {
        video.controls = true;
        play.hidden = true;
        video.focus();
        try { await video.play(); }
        catch (_) { video.controls = false; play.hidden = false; play.focus(); }
      });
      video.tabIndex = 0;
      player.append(video, play);
      const summary = el('p', 'demo-summary', demo.summary);
      summary.id = 'demo-summary';
      section.append(heading, player, summary);
      li.append(section);
    }

    const media = projectMedia(project);
    if (media) {
      const frame = el('div', 'case-media');
      frame.append(media);
      li.append(frame);
    }
    const built = builtWith(project, stack);
    if (built) study.append(built);
    li.append(study);
    if (next) {
      const link = el('a', 'case-next');
      link.href = projectLink(next);
      link.append(el('span', 'case-next-label', 'Next project'), el('span', 'case-next-name', `${next.title} →`));
      li.append(link);
    }
    return li;
  };
  const projectCard = (project: Project, caseLabel: string) => {
    const li = el('li', 'project');
    li.id = projectSlug(project.title);
    const head = el('div', 'project-head');
    const title = el('h2', 'project-title', project.caseStudy ? null : project.title);
    const row = el('p', 'project-links');
    if (project.caseStudy) {
      // The whole card opens the case study: this link is stretched over it in CSS.
      const open = el('a', 'project-open', project.title);
      open.href = projectLink(project);
      open.setAttribute('aria-label', `${project.title} — ${caseLabel}`);
      title.append(open);
      const cue = el('span', 'project-case-label', `${caseLabel} →`);
      cue.setAttribute('aria-hidden', 'true');
      row.append(cue);
    }
    head.append(title, el('span', 'badge', project.meta));
    const body = el('div', 'project-body');
    const info = el('div', 'project-info');
    info.append(head);
    if (project.role) info.append(el('p', 'project-role', project.role));
    const summary = project.summary || project.description;
    info.append(summary ? el('p', 'project-desc', summary) : pendingEl('p', 'Details coming soon.'));
    if (project.deployment) info.append(el('p', 'project-deployment', project.deployment));

    const tags = project.cardTags;
    if (tags.length) {
      const ul = el('ul', 'tags');
      ul.setAttribute('aria-label', 'Technologies');
      tags.forEach((tag) => ul.append(el('li', 'tag', tag)));
      info.append(ul);
    }

    const links = project.links || {};
    const source = safeUrl(links.source);
    const live = safeUrl(links.live);
    if (source) row.append(externalLink(source, 'Source ↗'));
    if (live) row.append(externalLink(live, 'Live ↗'));
    if (row.childElementCount) info.append(row);
    body.append(info);

    if (project.diagram && Array.isArray(project.diagram.flow) && project.diagram.flow.length) {
      info.append(diagramEl(project.diagram));
    }

    const media = projectMedia(project);
    if (media) {
      li.classList.add('has-media');
      if (!projectShots(project).length) li.classList.add('has-chat');
      body.append(media);
    }
    li.append(body);
    return li;
  };

  const certifications = ({ certifications: items = [], certificationsPending }: Portfolio) => {
    if (!items.length) return [pendingEl('p', certificationsPending || 'Coming soon.')];
    return items.map((cert) => {
      const pending = cert.status === 'in-progress';
      const photo = !pending && CERTIFICATE_PHOTO_PATH.test(cert.photo);
      const url = !pending && safeUrl(cert.link);
      const row = el(photo ? 'button' : url ? 'a' : 'div');
      const preview = el('span', 'certificate-print');
      preview.setAttribute('aria-hidden', 'true');
      const placeholder = () => preview.replaceChildren(el('span', 'icon icon-certifications'));
      if (row instanceof HTMLButtonElement) {
        row.type = 'button';
        row.dataset.shot = cert.photo;
        row.dataset.shotLabel = `${cert.title} — ${cert.issuer}`;
        row.dataset.certificate = '';
        if (cert.photoCrop) {
          row.dataset.cropAspect = String(cert.photoCrop.aspectRatio);
          row.dataset.cropPosition = String(cert.photoCrop.positionY);
        }
        row.setAttribute('aria-haspopup', 'dialog');
        const img = el('img');
        img.alt = '';
        img.loading = 'lazy';
        // The list shows the small copy; the viewer opens the full photo (data-shot).
        const thumb = typeof cert.thumb === 'string' && CERTIFICATE_PHOTO_PATH.test(cert.thumb) ? cert.thumb : null;
        img.addEventListener('error', () => {
          if (thumb && img.getAttribute('src') === thumb) img.src = cert.photo;
          else placeholder();
        });
        img.src = thumb || cert.photo;
        if (cert.photoCrop) {
          img.style.aspectRatio = String(cert.photoCrop.aspectRatio);
          img.style.objectPosition = `center ${cert.photoCrop.positionY}%`;
        }
        preview.append(img);
      } else {
        placeholder();
        if (url && row instanceof HTMLAnchorElement) row.href = url;
      }
      const status = pending ? 'In progress' : cert.date;
      const detail = el('span', 'certificate-detail', joinParts([cert.issuer, status]));
      if (photo || url) {
        const arrow = el('span', 'icon icon-external');
        arrow.setAttribute('aria-hidden', 'true');
        detail.append(arrow);
      }
      row.append(preview, detail, el('strong', null, cert.title));
      return row;
    });
  };

  // A card with `video` is a Live Photo: a silent looping clip with the still as poster.
  const liveVideo = (item: Portfolio['outside'][number]) => {
    const video = el('video');
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = 'none';
    video.poster = item.photo;
    video.disablePictureInPicture = true;
    ['muted', 'loop', 'playsinline'].forEach((attr) => video.setAttribute(attr, ''));
    video.setAttribute('aria-hidden', 'true');
    if (!item.video) return video;
    [[item.video, 'video/mp4'], [item.video.replace(/\.mp4$/, '.webm'), 'video/webm']].forEach(([src, type]) => {
      const source = el('source');
      source.src = src;
      source.type = type;
      video.append(source);
    });
    return video;
  };

  const outside = ({ outside: items = [] }: Portfolio) => items.map((item, i) => {
    const li = el('li', 'deck-card');
    if (safeLocalVideo(item.video)) { li.append(liveVideo(item)); return li; }
    const img = el('img');
    img.src = item.photo;
    img.alt = ''; // decorative: the section description speaks for the photos
    // The deck opens on the first card: fetch it first instead of sharing bandwidth with the rest.
    img.loading = i === 0 ? 'eager' : 'lazy';
    img.fetchPriority = i === 0 ? 'high' : 'low';
    img.decoding = 'async';
    img.draggable = false;
    li.append(img);
    return li;
  });

  const paragraphs = (text: unknown) => typeof text === 'string'
    ? text.split(/\n\s*\n/).filter((part) => part.trim()).map((part) => el('p', null, part.trim())) : [];
  const pageHeading = (content: {title: string; intro?: string}, introClass?: string) => {
    if (!content) return [];
    const title = el('h1', 'personal-title', content.title);
    return introClass ? [title, el('p', introClass, content.intro)] : [title];
  };
  const moreHeading = ({ profile }: Portfolio) => {
    const name = el('h1', 'personal-title', profile.name);
    name.id = 'personal-heading';
    const heading = [name, el('p', 'personal-role', profile.title)];
    if (profile.availability) {
      const status = el('p', 'personal-availability', profile.availability);
      status.prepend(el('span', 'live-dot'));
      heading.push(status);
    }
    return heading;
  };
  const projectsHeading = ({ projectsPage }: Portfolio) => pageHeading(projectsPage, 'projects-page-intro');
  const stackHeading = ({ stackPage }: Portfolio) => pageHeading(stackPage, 'stack-page-intro');
  const resourcesHeading = ({ resourcesPage }: Portfolio) => {
    const nodes = pageHeading(resourcesPage, 'resources-page-intro');
    const heading = nodes.find((node) => node.tagName === 'H1');
    if (heading) heading.id = 'resources-heading';
    return nodes;
  };
  const guestbookHeading = ({ guestbook }: Portfolio) => {
    const nodes = pageHeading(guestbook, 'guestbook-intro');
    const title = nodes.find((node) => node.tagName === 'H1');
    if (title) title.id = 'guestbook-heading';
    return nodes;
  };
  const now = ({ now: content }: Portfolio) => {
    if (!content || !Array.isArray(content.items) || !content.items.length) return [];
    must('#now').hidden = false;
    const head = el('div', 'now-head');
    const heading = el('h2', 'history-title', content.title);
    heading.id = 'now-heading';
    head.append(heading);
    if (postDate(content.updated)) {
      const date = el('time', 'row-meta', postDate(content.updated));
      date.dateTime = content.updated;
      head.append(date);
    }
    const list = el('dl', 'now-list');
    content.items.forEach((item) => {
      const row = el('div', 'now-row');
      row.append(el('dt', null, item.label), el('dd', null, item.text));
      list.append(row);
    });
    return [head, list];
  };
  const guestbookShell = ({ guestbook: config }: Portfolio) => {
    if (!config) return [];
    const form = el('form', 'guestbook-form');
    form.noValidate = true;
    form.hidden = true;
    [['name', config.nameLabel], ['message', config.messageLabel]].forEach(([key, text]) => {
      const field = el('p', 'contact-field');
      const label = el('label', null, text);
      label.htmlFor = `guestbook-${key}`;
      const input = el(key === 'message' ? 'textarea' : 'input');
      input.id = `guestbook-${key}`;
      input.name = key;
      input.required = true;
      input.maxLength = key === 'name' ? 60 : 500;
      if (input instanceof HTMLTextAreaElement) input.rows = 4;
      else { input.type = 'text'; input.autocomplete = 'name'; }
      input.setAttribute('aria-describedby', `${input.id}-error`);
      const error = el('span', 'contact-error');
      error.id = `${input.id}-error`;
      field.append(label, input, error);
      form.append(field);
    });
    const trap = el('p', 'contact-trap');
    trap.setAttribute('aria-hidden', 'true');
    const trapLabel = el('label', null, 'Leave this field empty');
    trapLabel.htmlFor = 'guestbook-website';
    const trapInput = el('input');
    trapInput.id = 'guestbook-website';
    trapInput.name = 'website';
    trapInput.tabIndex = -1;
    trapInput.autocomplete = 'off';
    trap.append(trapLabel, trapInput);
    const foot = el('div', 'guestbook-foot');
    const button = el('button', 'contact-send', config.submitLabel);
    button.type = 'submit';
    foot.append(el('p', 'contact-note', config.notice), button);
    const status = el('p', 'guestbook-submit-status');
    status.setAttribute('role', 'status');
    form.append(trap, foot, status);
    const head = el('div', 'guestbook-list-head');
    head.append(el('h2', 'history-title', config.notesLabel), el('span', 'guestbook-total'));
    const list = el('ol', 'guestbook-list');
    const state = el('p', 'guestbook-state', config.loading);
    state.setAttribute('role', 'status');
    const retry = el('button', 'guestbook-retry text-link', config.retryLabel);
    retry.type = 'button';
    retry.hidden = true;
    const more = el('button', 'guestbook-more text-link', config.moreLabel);
    more.type = 'button';
    more.hidden = true;
    return [form, head, list, state, retry, more];
  };
  const resumeHeading = ({ resumePage }: Portfolio) => {
    const nodes = pageHeading(resumePage);
    const heading = nodes.find((node) => node.tagName === 'H1');
    if (heading) heading.id = 'resume-heading';
    return nodes;
  };
  // The resume as a sheet of paper, with the PDF to download or open beside it.
  const resume = ({ resumePage: page, profile }: Portfolio) => {
    if (!page) return [];
    const sheet = el('article', 'resume-sheet');
    const top = el('header', 'resume-top');
    top.append(el('h2', 'resume-name', page.name), el('p', 'resume-role', profile.title));
    const place = el('p', 'resume-place', profile.location);
    const email = typeof profile.email === 'string' ? profile.email.trim() : '';
    const mailto = safeUrl(`mailto:${email}`);
    if (mailto) place.prepend(Object.assign(el('a', null, email), { href: mailto }), ' | ');
    const contact = el('p', 'resume-contact');
    const contactLinks = [
      [profile.linkedin, page.linkLabels.linkedin],
      [profile.github, page.linkLabels.github],
      [page.website, page.linkLabels.website],
    ];
    contactLinks.forEach(([url, label]) => {
      const href = safeUrl(url);
      if (href) contact.append(externalLink(href, label, ''));
    });
    top.append(place, contact);
    sheet.append(top);
    const part = (title: string) => {
      const section = el('section', 'resume-part');
      section.append(el('h3', 'resume-part-title', title));
      sheet.append(section);
      return section;
    };
    if (page.summary) part(page.summaryTitle).append(el('p', null, page.summary));
    (page.sections || []).forEach((section) => {
      const box = part(section.title);
      (section.items || []).forEach((item) => {
        if ('heading' in item && item.heading) {
          const head = el('div', 'resume-item-head');
          head.append(el('strong', null, item.heading));
          if ('aside' in item && item.aside) head.append(el('span', null, item.aside));
          box.append(head);
        }
        if ('sub' in item && item.sub) box.append(el('p', 'resume-sub', item.sub));
        const list = el('ul', 'resume-bullets');
        (item.bullets || []).forEach((bullet) => {
          const li = el('li');
          if (bullet && typeof bullet === 'object') li.append(el('strong', null, `${bullet.label}: `), bullet.text);
          else li.textContent = bullet;
          list.append(li);
        });
        if (list.children.length) box.append(list);
      });
    });

    const side = el('aside', 'resume-side');
    if (page.intro) side.append(el('p', 'resume-intro', page.intro));
    const pdf = safeResume(profile.resume);
    if (pdf) {
      const download = el('a', 'btn btn-primary', 'Download PDF');
      download.href = pdf;
      download.setAttribute('download', '');
      const open = externalLink(pdf, 'Open PDF', 'btn btn-secondary');
      side.append(download, open);
    }
    return [side, sheet];
  };
  const linksHeading = ({ linksPage }: Portfolio) => {
    const nodes = pageHeading(linksPage, 'links-page-intro');
    const heading = nodes.find((node) => node.tagName === 'H1');
    if (heading) heading.id = 'links-heading';
    return nodes;
  };
  const profileLinks = ({ linksPage, profile, resumePage }: Portfolio) => (linksPage ? linksPage.groups : []).map((group, groupIndex) => {
    const section = el('section', 'links-group');
    const heading = el('h2', 'history-title', group.title);
    heading.id = `links-group-${groupIndex}`;
    section.setAttribute('aria-labelledby', heading.id);
    const list = el('ul', 'links-list');
    group.items.forEach((item) => {
      const { href, copy, detail } = profileLink(profile, item.key, Boolean(resumePage));
      const internal = href?.startsWith('./?');
      const active = href || copy;
      const row = el(href ? 'a' : copy ? 'button' : 'div', `profile-link${active ? '' : ' is-unavailable'}`);
      if (href && row instanceof HTMLAnchorElement) {
        row.href = href;
        if (!href.startsWith('mailto:') && !internal) { row.target = '_blank'; row.rel = 'noopener noreferrer'; }
      } else if (copy && row instanceof HTMLButtonElement) {
        row.type = 'button';
        row.dataset.copy = copy;
        row.setAttribute('aria-label', `Copy ${item.label} username ${copy}`);
      }
      const icon = el('span', 'link-icon');
      icon.setAttribute('aria-hidden', 'true');
      icon.append(el('span', `icon icon-${item.key}`));
      const words = el('span', 'link-copy');
      words.append(el('span', 'link-label', item.label));
      if (detail) {
        const info = el('span', 'link-detail', detail);
        if (copy) info.setAttribute('data-copy-label', '');
        words.append(info);
      }
      row.append(icon, words);
      if (active) {
        const action = el('span', `icon icon-${copy ? 'copy' : internal ? 'arrow-right' : 'external'}`);
        action.setAttribute('aria-hidden', 'true');
        row.append(action);
      } else row.append(el('span', 'link-status', 'Coming soon'));
      const li = el('li');
      li.append(row);
      list.append(li);
    });
    section.append(heading, list);
    return section;
  });
  const personal = ({ more, projects }: Portfolio) => {
    if (!more) return [];
    const intro = paragraphs(more.intro);
    const project = projects.find(item => item.title === more.caseStudy?.project);
    if (!project?.caseStudy) return intro;
    const link = el('a', 'personal-case text-link', more.caseStudy.label);
    link.href = projectLink(project);
    return [...intro, link];
  };
  // Laid out like the Links page: a titled group of rows, each an icon tile, the
  // name with its note under it, and an arrow when it links somewhere.
  const resources = ({ resources: groups = [] }: Portfolio) => groups.map((group, groupIndex) => {
    const section = el('section', 'links-group');
    const heading = el('h2', 'history-title', group.category);
    heading.id = `resources-group-${groupIndex}`;
    section.setAttribute('aria-labelledby', heading.id);
    const list = el('ul', 'links-list');
    group.items.forEach((item) => {
      const kind = `profile-link${item.icon ? '' : ' no-icon'}`;
      const row = item.href ? externalLink(item.href, '', kind) : el('div', kind);
      if (item.icon) {
        const icon = el('span', 'link-icon');
        icon.setAttribute('aria-hidden', 'true');
        icon.append(stackIconEl(item.icon, item.color));
        row.append(icon);
      }
      const words = el('span', 'link-copy');
      words.append(el('span', 'link-label', item.name), el('span', 'link-detail', item.note));
      row.append(words);
      if (item.href) {
        const action = el('span', 'icon icon-external');
        action.setAttribute('aria-hidden', 'true');
        row.append(action);
      }
      const li = el('li');
      li.append(row);
      list.append(li);
    });
    section.append(heading, list);
    return section;
  });
  const renderers: Record<string, (data: Portfolio) => ChildNode[]> = { experience, education, stack, stackHeading, projects, projectsHeading, certifications, moreHeading, personal, resources, resourcesHeading, linksHeading, profileLinks, resumeHeading, resume, now, guestbookHeading, guestbook: guestbookShell };

  const showLoadError = (container: HTMLElement) => {
    const tag = container.tagName === 'UL' || container.tagName === 'OL' ? 'li' : 'p';
    container.replaceChildren(pendingEl(tag, 'Content failed to load.'));
  };

  // The static markup carries the email as a no-JS fallback; data.js wins.
  const applyEmail = ({ profile }: Portfolio) => {
    const email = typeof profile.email === 'string' ? profile.email.trim() : '';
    if (!safeUrl(`mailto:${email}`)) return;
    $$<HTMLAnchorElement>('a[data-email]').forEach((link) => {
      link.href = `mailto:${email}`;
      const address = $('[data-email-address]', link);
      if (address) address.textContent = email;
    });
    $$('button[data-email]').forEach((button) => {
      button.dataset.copy = email;
      button.setAttribute('aria-label', `Copy email address ${email}`);
      const label = $('[data-copy-label]', button);
      if (label) label.textContent = email;
    });
  };

  // A "Resume" button joins "Email me" once data.js points at a PDF; it opens the
  // Resume page with the page curtain, like every other page change.
  const applyResume = (data: Portfolio) => {
    const { profile } = data;
    const href = safeResume(profile.resume);
    if (!href) return;
    const actions = $('.poster-actions');
    if (!actions) return;
    const link = el('a', 'pill');
    const icon = el('b', null, '↗');
    icon.setAttribute('aria-hidden', 'true');
    link.append(icon, 'Résumé');
    link.href = data.resumePage ? './?view=resume' : href;
    actions.append(link);
  };

  const modeFor = (name: string) => {
    const slug = caseSlug(window.location);
    if (name === 'projects') return root.classList.contains('view-case') ? `case:${slug}` : root.classList.contains('view-projects') ? 'all' : 'home';
    if (name === 'stack') return root.classList.contains('view-stack') ? 'sheet' : 'home';
    return /\bview-/.test(root.className) ? 'hidden' : 'home';
  };
  // Even a preload="none" video fetches its poster, and creating a second
  // lazy image for a Home snapshot can start both loads. Build the fan once.
  const renderDeck = (data: Portfolio) => {
    if (!root.classList.contains('view-more')) return;
    const list = must('[data-render="outside"]');
    if (list.childElementCount) return;
    try {
      list.replaceChildren(...outside(data));
      photoDeck.init(data);
    } catch (error) {
      console.error('[portfolio] failed to render outside', error);
      showLoadError(list);
    }
  };
  const headings = (data: Portfolio) => {
    const head = (id: string, index: string, label: string) => {
      const heading = $(`#${id}-heading`);
      if (!heading) return;
      const tag = $('.divider-index', heading);
      if (tag) {
        tag.textContent = index;
        heading.lastChild!.textContent = ` ${label} `;
        return;
      }
      // A Home panel head: the title, and its number above it (no words repeating the title).
      heading.textContent = label;
      const small = $('.panel-label', heading.parentElement ?? document);
      if (small) small.textContent = index.replace(' //', '');
    };
    head('projects', '02 //', 'Projects');
    head('stack', '03 //', 'Stack');
    head('contact', '05 //', 'Get in touch');
    if (root.classList.contains('view-more')) { head('outside', '01 //', 'Outside the IDE'); head('contact', '02 //', 'Terminal'); }
    if (/\bview-(projects|case)\b/.test(root.className)) head('projects', '01 //', 'All projects');
    const stackPage = root.classList.contains('view-stack');
    if (stackPage) head('stack', '01 //', 'Stack');
    // The shared GitHub panel sits under Stack's h1 on its own page and h2 on Home.
    const github = $('.github-title');
    const level = stackPage ? 'h2' : 'h3';
    if (github && github.localName !== level) github.replaceWith(el(level, 'github-title', github.textContent));
    const page = Object.entries({ more: data.more, projects: data.projectsPage, stack: data.stackPage, resources: data.resourcesPage, links: data.linksPage, guestbook: data.guestbook, resume: data.resumePage })
      .find(([view]) => root.classList.contains(`view-${view}`));
    const slug = caseSlug(window.location);
    const project = root.classList.contains('view-case') && data.projects.find(item => projectSlug(item.title) === `project-${slug}`);
    const siteName = data.profile.siteName || data.profile.name;
    const preview = project ? casePreview(project, site, siteName) : null;
    canonical.href = preview?.url ?? site;
    for (const { tag, key, home } of tags) tag.content = preview?.meta[key] ?? home;
    if (preview) document.title = preview.title;
    else if (page && page[1]) document.title = `${page[1].title} • ${siteName}`;
    else document.title = `${siteName} • ${data.profile.title}`;
  };
  const changeView = (data: Portfolio) => {
    variants.forEach((entry, container) => {
      const mode = modeFor(container.dataset.render ?? '');
      if (entry.mode === mode) return;
      entry.cache.set(entry.mode, [...container.childNodes]);
      if (!entry.cache.has(mode)) entry.cache.set(mode, renderers[container.dataset.render ?? ''](data));
      container.replaceChildren(...entry.cache.get(mode)!);
      entry.mode = mode;
    });
    renderDeck(data);
    headings(data);
  };
  const init = (data: Portfolio | null) => {
    const containers = $$('[data-render]');
    const errors = validateData(data);
    if (errors.length) console.warn('[portfolio] data.js problems:', errors);
    if (!data) { containers.forEach(showLoadError); return; }
    applyEmail(data);
    applyResume(data);
    containers.forEach((container) => {
      const build = renderers[container.dataset.render ?? ''];
      if (!build) return;
      try {
        container.replaceChildren(...build(data));
      } catch (error) {
        console.error(`[portfolio] failed to render ${container.dataset.render}`, error);
        showLoadError(container);
      }
    });
    $$('[data-render="projects"], [data-render="stack"]').forEach((container) => {
      variants.set(container, { mode: modeFor(container.dataset.render ?? ''), cache: new Map() });
    });
    renderDeck(data);
    headings(data);
  };

  return { init, changeView };
})();
