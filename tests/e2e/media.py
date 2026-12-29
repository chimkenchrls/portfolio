"""Cold media requests and first in-place visits, on Vite or its production preview."""
import re
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from common import URL, MORE, check, finish, offline_api

BASE = URL.split('#')[0]
PORTRAIT = ('hero-cutout', 'hero-chrome', 'burn-noise')


def cold(browser, url):
    context = browser.new_context(first_visit=True, viewport={'width': 1280, 'height': 900})
    offline_api(context)
    page = context.new_page()
    requests = []
    page.on('request', lambda req: requests.append(Path(urlsplit(req.url).path).name))
    page.goto(url, wait_until='networkidle')
    return page, requests


def check_home(page, requests):
    page.wait_for_function("""() => [...document.querySelectorAll('.portrait img, .snapshots img')]
      .every(img => img.complete && img.naturalWidth)""")
    # Count transfers in this document, excluding cache hits and Vite reloads.
    transfers = page.evaluate("""performance.getEntriesByType('resource')
      .filter(entry => entry.transferSize > 0).map(entry => new URL(entry.name).pathname.split('/').pop())""")
    portraits = [name for name in transfers if name.startswith(PORTRAIT)]
    check('Home downloads both portraits and the burn texture once',
          all(sum(name.startswith(asset) for name in portraits) == 1 for asset in PORTRAIT), portraits)
    check('the filter uses the preloaded texture', page.evaluate("""
      document.querySelector('#silver-burn feImage').href.baseVal === document.querySelector('#burn-noise').href
    """))
    photos = page.evaluate('PORTFOLIO_DATA.showcase.outsidePhotos.map(i => PORTFOLIO_DATA.outside[i].photo)')
    check('Home requests only the snapshot subset of the About deck',
          # A request may be a smaller copy, outside-3-320w.webp for outside-3.webp.
          {re.sub(r'-\d+w(?=\.webp$)', '', name) for name in requests if name.startswith('outside-')}
          == {Path(src).name for src in photos})


def check_about(page, requests):
    page.locator('.deck').scroll_into_view_if_needed()
    page.wait_for_function("document.querySelector('.deck-card img').naturalWidth > 0")
    poster = page.locator('.deck video').evaluate('video => video.poster')
    check('About requests the Live Photo poster', Path(poster).name in requests)
    check('the clip waits until selected', not any(name.endswith(('.mp4', '.webm')) for name in requests))


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page, requests = cold(browser, BASE)
    check_home(page, requests)
    page.context.close()

    page, requests = cold(browser, MORE)
    check('direct About skips the Home portrait and filter', not any(name.startswith(PORTRAIT) for name in requests))
    check_about(page, requests)
    page.context.close()

    page, requests = cold(browser, BASE + '?view=resume')
    hidden = [name for name in requests if name.startswith((*PORTRAIT, 'outside-'))]
    check('direct résumé skips Home and About media', page.is_visible('.resume-sheet') and not hidden, hidden)
    origin = page.evaluate('performance.timeOrigin')
    page.click('.notch-ck')
    page.wait_for_selector('html.is-home.intro-play')
    check_home(page, requests)
    page.wait_for_selector('html.intro-play', state='detached')
    page.click('.top-nav [data-notch="more"]')
    page.wait_for_selector('.deck.is-fan')
    check_about(page, requests)
    page.locator('.deck-dot').last.click()
    page.go_back()
    page.wait_for_selector('.portrait')
    page.go_forward()
    page.wait_for_selector('.deck.is-fan')
    check('history preserves the selected photo and one set of controls in place',
          page.evaluate('performance.timeOrigin') == origin and page.locator('.deck-dots').count() == 1
          and page.locator('.deck-dot').last.get_attribute('aria-pressed') == 'true')
    browser.close()
finish()
