"""Opening portrait, silver toggle, responsive layout and motion preferences."""
from playwright.sync_api import sync_playwright
from common import URL, check, finish, new_page, offline_api

BASE = URL.split('#')[0]
PORTRAIT = '#home .portrait'


def hit(page, selector):
    return page.locator(selector).evaluate("""node => {
        const r = node.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight &&
            node.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    }""")


def silver(page):
    return page.locator(PORTRAIT).get_attribute('aria-pressed') == 'true'


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    # Hold back the profile so we can compare the first frame with the
    # enhanced layout. Local fonts must work without Google's stylesheet.
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, reduced_motion='reduce')
    offline_api(ctx)
    pending = []
    ctx.route('https://fonts.googleapis.com/**', lambda route: route.abort())
    ctx.route('**/assets/data.js*', lambda route: pending.append(route))
    p = ctx.new_page()
    p.goto(BASE, wait_until='commit')
    p.wait_for_selector('.name-part')
    p.wait_for_function("""() => [...document.querySelectorAll('.portrait img')]
      .every(img => img.complete && img.naturalWidth)""")
    check("the portrait and burn texture load before profile data arrives", p.evaluate("""
      ['hero-cutout', 'hero-chrome', 'burn-noise'].every(file =>
        performance.getEntriesByType('resource').some(entry => entry.name.includes('/assets/' + file)))
    """))
    p.evaluate('document.fonts.ready')
    check("the name uses the local serif before scripts run", p.evaluate("""() =>
      Array.from(document.fonts).some(f => f.family.includes('Instrument Serif') && f.status === 'loaded')
    """))
    positions = """() => [...document.querySelectorAll('.name-part, .poster-actions a[data-email], .meta div')]
      .map(node => { const r = node.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y)]; })"""
    first = p.evaluate(positions)
    check("the name starts on three phone lines", len(first) == 5 and len({y for x, y in first[:3]}) == 3)
    pending[0].continue_()
    p.wait_for_selector('.poster-actions a[href*="resume"]')
    check("the name, email and social links stay put when the résumé arrives", first == p.evaluate(positions))
    ctx.close()

    # Observe the whole phone entrance, including the short blink, without
    # relying on screenshot timing or sleeping until a particular frame.
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, first_visit=True)
    offline_api(ctx)
    p = ctx.new_page()
    p.add_init_script("""window.introFrames = [];
      document.addEventListener('DOMContentLoaded', () => {
        const cut = document.querySelector('.silver-cut');
        const ck = document.querySelector('.notch-ck .assistant-sprite');
        const face = document.querySelector('.portrait');
        function sample() {
          if (!document.documentElement.classList.contains('intro-play')) return;
          introFrames.push([Number(cut.getAttribute('intercept')), ck.style.backgroundPosition,
            getComputedStyle(face, '::before').opacity, face.getAttribute('aria-pressed')]);
          requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      })""")
    p.goto(BASE, wait_until='domcontentloaded')
    p.wait_for_function("!document.documentElement.classList.contains('intro-play')", timeout=5000)
    frames = p.evaluate('introFrames')
    check("the phone starts in chrome without changing the toggle", frames and frames[0][2] == '1'
          and all(f[3] == 'false' for f in frames))
    check("the silver threshold passes through the portrait", any(-16 < f[0] < 1 for f in frames))
    check("CK looks down, blinks and faces front", '50% 100%' in [f[1] for f in frames]
          and '0% 0%' in [f[1] for f in frames] and frames[-1][1] == '50% 50%')
    check("the intro settles in colour", p.locator(PORTRAIT).evaluate("""n =>
        !n.matches('.is-switching, .using-lens') && getComputedStyle(n, '::before').opacity === '0'"""))
    p.reload(wait_until='domcontentloaded')
    p.touchscreen.tap(195, 450)
    check("a tap skips the intro without toggling silver", not silver(p)
          and not p.locator('html.intro-play, .portrait.is-switching').count())
    p.touchscreen.tap(195, 450)
    check("the next tap toggles silver", silver(p))
    ctx.close()

    # Record the entrance before waiting for slow resources.
    ctx = browser.new_context(viewport={'width': 1280, 'height': 800})
    offline_api(ctx)
    p = ctx.new_page()
    p.add_init_script("""document.addEventListener('animationstart', event => {
        (window.entrance ||= []).push(event.animationName);
    })""")
    p.goto(BASE, wait_until='domcontentloaded')
    p.wait_for_function("window.entrance?.includes('portrait-in') && entrance.includes('poster-rise')")
    p.keyboard.press("Escape")
    check("keyboard input skips the intro", not p.evaluate("document.documentElement.classList.contains('intro-play')"))
    p.wait_for_function("document.fonts.ready")
    portrait = p.locator(PORTRAIT)
    portrait.hover()
    check("the chrome lens follows the pointer", portrait.evaluate("n => n.classList.contains('using-lens') && parseFloat(n.querySelector('.chrome').style.getPropertyValue('--lens-radius')) > 0"))
    p.mouse.move(10, 100)
    check("the lens clears on exit", not portrait.evaluate("n => n.classList.contains('using-lens')"))
    portrait.click()
    check("a click starts the silver reveal", silver(p) and portrait.evaluate("n => n.classList.contains('is-switching')"))
    portrait.click()
    p.wait_for_function("!document.querySelector('.portrait').classList.contains('is-switching')")
    check("a second click reverses the reveal", not silver(p))
    portrait.focus()
    p.keyboard.press('Enter')
    p.wait_for_function("!document.querySelector('.portrait').classList.contains('is-switching')")
    check("Enter sets the silver finish", silver(p) and portrait.evaluate("n => getComputedStyle(n, '::before').opacity === '1'"))
    p.keyboard.press('Space')
    check("Space restores color", not silver(p))
    p.evaluate("scrollTo(0, innerHeight * .35)")
    p.wait_for_function("document.querySelector('.letter').style.transform.startsWith('translateY(-')")
    p.evaluate("scrollTo(0, 0)")
    p.wait_for_function("document.querySelector('.letter').style.transform === 'translateY(0%)'")
    check("returning to the top does not replay the intro", not p.evaluate("document.documentElement.classList.contains('intro-play')"))
    ctx.close()

    for width, height in [(1440, 900), (1024, 700), (768, 1024), (390, 844), (320, 568), (844, 390), (568, 320)]:
        phone = width < 640 or height < 500
        ctx, p, errors = new_page(browser, width, height, url=BASE, reduced_motion='reduce',
                                  first_visit=phone, has_touch=phone, is_mobile=phone)
        prefix = f"{width}×{height}"
        check(f"{prefix}: reduced motion skips the intro", not p.evaluate("document.documentElement.classList.contains('intro-play')"))
        check(f"{prefix}: original images load", p.locator('.portrait img').evaluate_all("ns => ns.length === 2 && ns.every(n => n.complete && n.naturalWidth > 0)"))
        check(f"{prefix}: full name is accessible", p.get_by_role("heading", name="Kenneth Charles Valdez", level=1).count() == 1)
        rows = p.locator("#hero-name .name-part").evaluate_all("ns => new Set(ns.map(n => Math.round(n.getBoundingClientRect().top))).size")
        check(f"{prefix}: name fits its intended lines", rows == (3 if width < 640 and height >= width else 1), rows)
        check(f"{prefix}: poster fills the opening screen", abs(p.locator("#about").bounding_box()["y"] - height) <= 2)
        check(f"{prefix}: no horizontal overflow", p.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        for selector in ('.poster-actions [data-email]', '.poster-actions [href*="resume"]', '.meta .discord', '.top-nav .brand'):
            check(f"{prefix}: {selector} is reachable", hit(p, selector))
        for theme in ('light', 'dark'):
            if p.evaluate("document.documentElement.dataset.theme") != theme:
                p.click('.showcase > header .theme-toggle')
            portrait = p.locator(PORTRAIT)
            activate = portrait.tap if phone else portrait.click
            activate()
            check(f"{prefix} {theme}: instant silver on reduced motion", silver(p) and
                  not portrait.evaluate("n => n.matches('.using-lens,.is-switching')"))
            activate()
            check(f"{prefix} {theme}: instant return to color", not silver(p))
        check(f"{prefix}: no page errors", not errors, str(errors))
        ctx.close()
    browser.close()
finish()
