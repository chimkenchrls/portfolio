"""Now and project demos."""
import os
from playwright.sync_api import sync_playwright
from common import URL, check, finish, offline_api

BASE = URL.split('#')[0].split('?')[0]
SHOTS = os.environ.get('SHOTS')


def context(browser, width=1280, height=900, **opts):
    ctx = browser.new_context(viewport={'width': width, 'height': height}, reduced_motion='reduce', **opts)
    offline_api(ctx)
    ctx.route('**/github-contributions-api.jogruber.de/**', lambda r: r.abort())
    return ctx


def shot(page, name, selector=None):
    if not SHOTS:
        return
    page.evaluate('document.fonts.ready')
    page.wait_for_timeout(300)
    for video in page.locator('.demo-video').all():
        video.evaluate('async v => { const poster = new Image(); poster.src = v.poster; await poster.decode(); }')
        page.wait_for_function("document.querySelector('.demo-video').readyState >= 1")
    if selector:
        page.locator(selector).screenshot(path=f'{SHOTS}/{name}.png', animations='disabled')
    else:
        page.evaluate('window.scrollTo({top:0,behavior:"instant"})')
        page.screenshot(path=f'{SHOTS}/{name}.png', full_page=True, animations='disabled')


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    ctx = context(browser)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(BASE + '?view=more', wait_until='domcontentloaded')
    check('More about me omits the disabled Now section', not page.is_visible('#now'))
    shot(page, 'more-desktop')
    page.goto(BASE + '?view=case&p=ambiancy', wait_until='domcontentloaded')
    video = page.locator('.demo-video')
    video.wait_for()
    check('the case study has a user-controlled video and captions', page.is_visible('.demo-play') and video.get_attribute('preload') == 'metadata' and video.locator('track[kind="captions"]').count() == 1 and video.get_attribute('autoplay') is None)
    video.scroll_into_view_if_needed()
    page.click('.demo-play')
    page.wait_for_function("document.querySelector('.demo-video').currentTime > 0.3")
    video.evaluate('v => v.pause()')
    check('the actual MP4 decodes and plays in the browser', video.evaluate('v => !v.error && v.controls && v.videoWidth === 1280 && v.videoHeight === 800') and not page.is_visible('.demo-play'))
    check('the notch stays on the case study with Projects lit', page.is_visible('.top-nav') and page.get_attribute('.top-nav [aria-current]', 'data-notch') == 'projects')
    shot(page, 'demo-desktop')
    page.goto(BASE + '?view=case&p=thready', wait_until='domcontentloaded')
    check('projects without a recording do not show an empty player', page.locator('.demo-video').count() == 0)
    page.goto(BASE + '#about', wait_until='domcontentloaded')
    check('Now is absent from Home', not page.is_visible('#now'))
    check('no browser errors on desktop', not errors, '; '.join(errors))
    ctx.close()

    ctx = context(browser, 390, 844, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    page.goto(BASE + '?view=more', wait_until='domcontentloaded')
    check('phone: More about me omits Now and has no horizontal overflow', not page.is_visible('#now') and page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
    shot(page, 'more-mobile')
    page.goto(BASE + '?view=case&p=ambiancy', wait_until='domcontentloaded')
    check('phone: the demo fits and waits for the visitor to press play', page.is_visible('.demo-play') and page.locator('.demo-video').evaluate('v=>v.getBoundingClientRect().width <= innerWidth && v.paused && !v.controls'))
    shot(page, 'demo-mobile')
    ctx.close()
    browser.close()
finish()
