type Attrs = Record<string, string | number>;
import type { Contribution, Portfolio } from './types.ts';
import { parseContributions, buildContributionWeeks, skeletonDays, monthLabels, dotRadius, groupDigits } from './core.ts';
import { $, el, must } from './dom.ts';

// GitHub contributions — reserve the calendar under Stack while it loads

export const githubGraph = (() => {
  const API = 'https://github-contributions-api.jogruber.de/v4';
  const CELL = 14;
  const DOT = 10;
  const TIMEOUT_MS = 5000;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const svgEl = (tag: string, attrs: Attrs) => {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, String(value)));
    return node;
  };

  // With `placeholder`, draws the empty grid shown while loading: same size
  // as the real graph, no labels or tooltips.
  const draw = (graph: HTMLElement, days: Contribution[], placeholder = false) => {
    const weeks = buildContributionWeeks(days);
    const width = weeks.length * CELL;
    const height = 7 * CELL;
    // Scales to the panel width: the whole year always fits, never scrolls.
    const svg = svgEl('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img' });
    svg.setAttribute('aria-label', placeholder ? 'Loading GitHub contributions' : 'GitHub contribution activity over the last year');
    weeks.forEach((week, col) => {
      week.forEach((d, row) => {
        if (!d) return;
        const dot = svgEl('circle', {
          cx: col * CELL + CELL / 2,
          cy: row * CELL + CELL / 2,
          r: dotRadius(d.level, DOT),
          fill: 'currentColor',
        });
        if (d.level === 0) dot.setAttribute('class', 'github-dot-empty');
        if (!placeholder) {
          const title = svgEl('title', {});
          title.textContent = `${d.count} contribution${d.count === 1 ? '' : 's'} on ${d.date}`;
          dot.append(title);
        }
        svg.append(dot);
      });
    });
    const months = el('div', 'github-months');
    months.setAttribute('aria-hidden', 'true');
    (placeholder ? [] : monthLabels(weeks)).forEach(({ col, label }) => {
      const tag = el('span', 'github-month', label);
      tag.style.left = `min(${(col / weeks.length) * 100}%, 100% - 3ch)`;
      months.append(tag);
    });
    graph.replaceChildren(months, svg);
  };

  const load = async (panel: HTMLElement, username: string) => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(`${API}/${encodeURIComponent(username)}?y=last`, { signal: controller.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const parsed = parseContributions(await response.json());
      if (!parsed) throw new Error('Unusable contributions payload');
      draw(must('.github-graph', panel), parsed.days);
      must('.github-total', panel).textContent =
        `${groupDigits(parsed.total)} contribution${parsed.total === 1 ? '' : 's'} in the last year`;
    } catch {
      // Keep the panel and its empty grid: collapsing it would shift the page.
      must('.github-total', panel).textContent = 'contributions unavailable right now';
    } finally {
      window.clearTimeout(timer);
    }
  };

  const init = (data: Portfolio) => {
    const panel = $('.github-panel');
    const profile = data?.profile;
    const username = typeof profile?.githubUsername === 'string' ? profile.githubUsername.trim() : '';
    if (!panel || !username || typeof fetch !== 'function' || typeof AbortController !== 'function') return;

    const link = must<HTMLAnchorElement>('.github-user', panel);
    link.href = `https://github.com/${encodeURIComponent(username)}`;
    link.textContent = `@${username} ↗`;

    // Show the panel at its final size immediately, with an empty grid.
    draw(must('.github-graph', panel), skeletonDays(Date.now()), true);
    must('.github-total', panel).textContent = 'loading contributions…';
    panel.hidden = false;

    const section = document.getElementById('stack');
    if (!('IntersectionObserver' in window) || !section) { load(panel, username); return; }
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      load(panel, username);
    }, { rootMargin: '400px 0px' });
    observer.observe(section);
  };

  return { init };
})();
