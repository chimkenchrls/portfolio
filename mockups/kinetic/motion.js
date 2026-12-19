(() => {
  'use strict';
  const get = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const data = PORTFOLIO_DATA;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 960px)');
  const clamp = x => Math.max(0, Math.min(1, x));
  function add(parent, tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    parent.append(node);
    return node;
  }

  for (const link of all('[data-profile]')) {
    link.href = data.profile[link.dataset.profile];
  }
  get('.email-me').href = 'mailto:' + data.profile.email;

  // Keep Home in the preview and send page shortcuts to the full portfolio.
  for (const link of [get('.brand'), get('.footer-nav [data-section="home"]')]) {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      get('.footer-top').click();
    });
  }
  const pages = all('.footer-nav a');
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!/^[1-5]$/.test(event.key) || event.target.closest('input, textarea, select, [contenteditable]')) return;
    event.preventDefault();
    get('dialog[open]')?.close();
    pages[Number(event.key) - 1].click();
  });
  get('.summary').textContent = data.profile.bio;
  get('.location').textContent = data.profile.location + ' · GMT+8';
  get('.bio p').textContent = data.profile.bio;
  const snapshots = get('.snapshots');
  for (const index of [3, 5, 0]) {
    const image = add(snapshots, 'img');
    image.alt = '';
    image.draggable = false;
    image.loading = 'lazy';
    image.src = data.outside[index].photo;
  }
  function rotatePhotos(backward) {
    if (backward) snapshots.append(snapshots.firstElementChild);
    else snapshots.prepend(snapshots.lastElementChild);
  }
  let holdTimer;
  let held = false;
  function endHold() {
    clearTimeout(holdTimer);
    snapshots.classList.remove('is-color');
  }
  snapshots.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    held = false;
    holdTimer = setTimeout(() => {
      held = true;
      snapshots.classList.add('is-color');
    }, 300);
  };
  snapshots.onpointerup = endHold;
  snapshots.onpointercancel = endHold;
  snapshots.onpointerleave = endHold;
  snapshots.oncontextmenu = event => event.preventDefault();
  snapshots.onclick = event => {
    if (held && event.detail) return;
    rotatePhotos(event.target === snapshots.firstElementChild);
  };
  snapshots.onkeydown = event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      rotatePhotos(event.key === 'ArrowLeft');
    }
  };

  const discord = get('.discord');
  let resetLabel;
  discord.onclick = async () => {
    clearTimeout(resetLabel);
    try {
      await navigator.clipboard.writeText(data.profile.discord);
      discord.textContent = 'Copied';
    } catch {
      discord.textContent = data.profile.discord;
    }
    resetLabel = setTimeout(() => { discord.textContent = 'Discord'; }, 3000);
  };
  for (const group of data.stack) {
    const row = add(get('.tools'), 'article');
    add(row, 'strong', group.category);
    const tools = add(row, 'div');
    for (const item of group.items) {
      const tool = add(tools, 'span');
      if (item.icon) {
        const icon = add(tool, 'img');
        icon.alt = '';
        icon.src = './assets/icons/stack/' + item.icon + '.svg';
      }
      tool.append(item.name);
    }
  }
  for (const cert of data.certifications) {
    const link = add(get('.proof'), 'a');
    link.href = cert.link || cert.photo;
    add(link, 'strong', cert.title);
    add(link, 'span', cert.issuer + ' · ' + cert.date + ' ↗');
  }

  const sound = get('.sound');
  let audio;
  function chime(note) {
    if (!audio || sound.getAttribute('aria-pressed') !== 'true') return;
    const wave = audio.createOscillator();
    const volume = audio.createGain();
    wave.frequency.value = note;
    volume.gain.setValueAtTime(.04, audio.currentTime);
    volume.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + .32);
    wave.connect(volume).connect(audio.destination);
    wave.start();
    wave.stop(audio.currentTime + .35);
  }
  sound.onclick = () => {
    audio ||= new AudioContext();
    audio.resume();
    sound.setAttribute('aria-pressed', sound.getAttribute('aria-pressed') !== 'true');
    chime(660);
  };
  document.addEventListener('click', event => {
    if (event.isTrusted && event.target.closest('button:not(.sound), a')) chime(440);
  });

  const portrait = get('.portrait');
  const chrome = get('.chrome');
  portrait.onclick = () => portrait.setAttribute('aria-pressed', portrait.getAttribute('aria-pressed') !== 'true');
  portrait.onpointermove = e => {
    if (reduced.matches) return;
    portrait.classList.add('using-lens');
    const bounds = portrait.getBoundingClientRect();
    chrome.style.setProperty('--x', e.clientX - bounds.left + 'px');
    chrome.style.setProperty('--y', e.clientY - bounds.top + 'px');
    chrome.style.setProperty('--lens-radius', bounds.width * .32 + 'px');
  };
  portrait.onpointerleave = () => {
    portrait.classList.remove('using-lens');
    chrome.style.removeProperty('--lens-radius');
  };
  const faces = all('.ck');
  function direction(delta) {
    return Math.abs(delta) > 40 ? Math.sign(delta) : 0;
  }
  document.addEventListener('pointermove', event => {
    if (reduced.matches || event.pointerType !== 'mouse') return;
    for (const face of faces) {
      const rect = face.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight) continue;
      const x = direction(event.clientX - rect.left - rect.width / 2);
      const y = direction(event.clientY - rect.top - rect.height / 2);
      face.style.backgroundPosition = `${50 + x * 46}% ${50 + y * 46}%`;
    }
  });

  // Keep each name together so the rolling letters can wrap into three lines.
  const word = get('.word');
  word.replaceChildren();
  for (const part of data.profile.name.split(' ')) {
    const line = add(word, 'span', '', 'name-part');
    for (const letter of part) add(line, 'span', letter, 'letter');
  }
  const tracks = all('.letter');

  const graphs = [
    ['Infrastructure','Terraform & Google Cloud Run'],
    ['CI/CD','GitHub Actions'],
    ['Containers','Docker & Compose'],
    ['Networking','Cloudflare Tunnel & Tailscale']
  ].map(([title, description]) => {
    const panel = add(get('.skills'), 'article');
    add(add(panel, 'p', title), 'span', description);
    const canvas = add(panel, 'canvas');
    canvas.width = 360;
    canvas.height = 200;
    canvas.setAttribute('aria-hidden', 'true');
    return canvas.getContext('2d');
  });
  function drawGraphs(progress) {
    graphs.forEach((ctx, index) => {
      ctx.clearRect(0, 0, 360, 200);
      for (let x = 0; x < 40; x++) {
        for (let y = 0; y < 20; y++) {
          const phase = x / 6 - progress * 6;
          const distance = Math.hypot(x - 20, y - 10);
          let bright;
          if (index === 0) bright = x % 4 < 2 && y > 10 + Math.sin(phase) * 6;
          if (index === 1) bright = Math.abs(y - 10 - Math.sin(phase) * 6) < 1.6;
          if (index === 2) bright = (x % 10 < 8 && y % 7 < 5 && x / 40 < progress);
          if (index === 3) bright = (distance + progress * 9) % 5 < 1.35;
          ctx.fillStyle = bright ? '#eee' : '#ffffff26';
          ctx.fillRect(22 + x * 8, 22 + y * 8, bright ? 4 : 2, bright ? 4 : 2);
        }
      }
    });
  }
  // Each cover is a real anchor, including the two tilted side views.
  const gallery = get('#projects');
  const featured = [...data.featured, 'pakisuyo-express', 'owlset'];
  const prints = featured.map(slug => {
    const project = data.projects.find(p => p.title.toLowerCase().replaceAll(' ', '-') === slug);
    const link = add(get('.orbit'), 'a', '', 'print');
    link.href = './?view=case&p=' + slug;
    link.setAttribute('aria-label', project.title + ' case study. ' + project.summary);
    const img = add(link, 'img');
    img.alt = '';
    img.src = project.media.cover || project.media.desktop;
    add(link, 'strong', project.title);
    add(link, 'span', project.summary);
    return { link, project };
  });
  const caption = get('.caption');
  const orbit = get('.orbit');
  const introEnd = .16;
  let current = -1;
  const last = prints.length - 1;
  function showPrints(progress) {
    // Leave the title in place while the first cover slides over it.
    const reveal = clamp((progress / introEnd - .16) / .84);
    orbit.style.visibility = reveal ? 'visible' : 'hidden';
    caption.style.visibility = reveal > .35 ? 'visible' : 'hidden';
    orbit.style.opacity = clamp(reveal * 4);
    caption.style.opacity = clamp((reveal - .35) / .65);
    if (!reveal) {
      current = -1;
      return;
    }
    // Slow down near the center of each cover so the caption is easy to read.
    const slide = clamp((progress - introEnd) / (1 - introEnd)) * last;
    const fraction = slide % 1;
    const position = Math.floor(slide) + fraction * fraction * (3 - 2 * fraction) - .85 * (1 - reveal) ** 2;
    const index = Math.max(0, Math.round(position));
    if (index !== current) {
      const { link, project } = prints[index];
      caption.href = link.href;
      get('.caption strong').textContent = project.title;
      get('.caption small').textContent = project.kind;
      get('.caption span').textContent = project.summary;
      if (current >= 0) chime(330 + 55 * index);
      current = index;
    }
    prints.forEach(({ link }, i) => {
      const offset = i - position;
      const distance = Math.abs(offset);
      const side = mobile.matches ? 83 : 46;
      const travel = -Math.sin(offset * .94) * side;
      const scale = 1 - .23 * distance;
      const depth = clamp(distance / 1.25);
      link.style.setProperty('--depth', depth * depth);
      link.style.setProperty('--glare', (50 + 49 * Math.tanh(offset * 2)) + '%');
      link.style.visibility = distance > 1.63 ? 'hidden' : 'inherit';
      link.style.opacity = clamp((1.63 - distance) * 4);
      link.style.zIndex = 10 - Math.round(distance * 5);
      link.style.transform = `translate(${travel}vw,${offset * 9}svh) perspective(1800px) rotateY(${-offset * 47}deg) rotateZ(${-offset * 3}deg) scale(${scale})`;
    });
  }
  function jumpTo(index) {
    const distance = gallery.offsetHeight - get('#projects .pinned').offsetHeight;
    const progress = index < 0 ? 0 : introEnd + (1 - introEnd) * index / last;
    scrollTo(0, gallery.offsetTop + distance * progress);
  }
  window.addEventListener('keydown', event => {
    if (!document.body.classList.contains('on-paper')) return;
    if (reduced.matches || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowRight') jumpTo((current + 1) % prints.length);
    if (event.key === 'ArrowLeft') jumpTo(current < 0 ? last : current - 1);
  });

  const skills = get('.skills');
  const home = get('#home');
  let scheduled = false;
  let previousProgress = -1;
  function update() {
    scheduled = false;
    const workTop = gallery.getBoundingClientRect().top;
    const workLength = gallery.offsetHeight - get('#projects .pinned').offsetHeight;
    document.body.classList.toggle('on-paper', workTop < 60 && workTop + gallery.offsetHeight > 60);
    if (reduced.matches) {
      previousProgress = -1;
      tracks.forEach(track => track.style.transform = '');
      return;
    }
    const graphTop = skills.getBoundingClientRect().top;
    const progress = clamp(scrollY / home.offsetHeight);
    if (progress !== previousProgress) {
      previousProgress = progress;
      tracks.forEach((track, i) => {
        const turns = clamp((progress - i * .015) / .7);
        track.style.transform = `translateY(${-turns * 265}%)`;
      });
    }
    if (graphTop < innerHeight && graphTop > -skills.offsetHeight) {
      drawGraphs(clamp((innerHeight - graphTop) / innerHeight));
    }
    if (workTop < innerHeight && workTop > -gallery.offsetHeight) {
      showPrints(clamp(-workTop / workLength));
    }
  }
  function resize() {
    if (reduced.matches) {
      for (const node of [orbit, caption]) node.removeAttribute('style');
      prints.forEach(({ link }) => link.removeAttribute('style'));
    }
    drawGraphs(1);
    update();
  }
  window.addEventListener('scroll', () => {
    if (!scheduled) requestAnimationFrame(update);
    scheduled = true;
  }, { passive: true });
  window.addEventListener('resize', resize);
  reduced.addEventListener('change', resize);
  document.fonts.ready.then(resize);
  resize();
})();
