"""In-place navigation retains the shell, cached content, drafts and history."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from common import URL, check, finish, offline_api, to_bottom

BASE = URL.split('#')[0].split('?')[0]
SHOTS = os.environ.get('SHOTS')
source = Path('/site/assets/data.js')
if not source.exists():
    source = Path(__file__).resolve().parents[2] / 'assets/data.js'
script = source.read_text()


def session(browser, width=1280, height=900, reduced='reduce', **options):
    ctx = browser.new_context(viewport={'width': width, 'height': height}, reduced_motion=reduced, **options)
    offline_api(ctx)
    ctx.route('**/assets/data.js*', lambda route: route.fulfill(content_type='text/javascript', body=script))
    reads = []
    def notes(route):
        reads.append(route.request.method)
        route.fulfill(json={'entries': [], 'total': 0, 'nextCursor': None})
    ctx.route('**/api/guestbook*', notes)
    ctx.route('**/github-contributions-api.jogruber.de/**', lambda route: route.fulfill(json={'contributions': []}))
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    return ctx, page, errors, reads


NOTCH = ('projects', 'stack', 'resources', 'more')


def click_view(page, view, phone=False):
    # The four pages sit in the notch (in CK's menu on phones); Links, Guestbook and Résumé in the footer.
    if view in NOTCH and not phone:
        page.hover('.notch-ck'); page.click(f'.top-nav [data-notch="{view}"]')
    elif view in NOTCH:
        page.click('.notch-ck')
        page.click(f'.phone-menu [data-view="{view}"]')
    elif view == 'guestbook':
        # Nothing links to the guestbook for now; it is still a page of its own.
        page.evaluate("v => { const a = document.createElement('a'); a.href = './?view=' + v; document.body.append(a); a.click(); a.remove(); }", view)
    else:
        to_bottom(page)
        page.click(f'footer [data-view="{view}"]')
    page.wait_for_function('view => document.documentElement.classList.contains("view-" + view)', arg=view)


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    ctx, page, errors, reads = session(browser)
    page.goto(BASE + '#contact')
    page.fill('#contact-message', 'A draft kept through page changes.')
    page.evaluate('window.shellProof = { notch: document.querySelector(".top-nav"), main: document.querySelector("main"), form: document.querySelector(".contact-form"), sky: document.querySelector(".sky"), origin: performance.timeOrigin }; document.querySelector("#assistant-input").value = "A chat draft";')
    documents = []
    page.on('request', lambda request: documents.append(request.url) if request.resource_type == 'document' else None)
    for view in ('links', 'more', 'projects', 'stack', 'resources', 'guestbook'):
        click_view(page, view)
        check(f'{view}: the shell and document survive', page.evaluate('shellProof.notch === document.querySelector(".top-nav") && shellProof.main === document.querySelector("main") && shellProof.sky === document.querySelector(".sky") && shellProof.origin === performance.timeOrigin'))
        lit = page.evaluate('[...document.querySelectorAll(".top-nav [aria-current]")].map(n => n.dataset.notch)')
        check(f'{view}: the notch lights its own link, or none', lit == ([view] if view in NOTCH else []), str(lit))
        check(f'{view}: no menu is left open after the visit', not page.locator('dialog[open]').count())
    page.locator('.guestbook-form').wait_for(state='visible')
    page.fill('#guestbook-name', 'Browser fixture')
    click_view(page, 'links')
    click_view(page, 'guestbook')
    check('guestbook draft and loaded notes survive a return', page.input_value('#guestbook-name') == 'Browser fixture' and reads == ['GET'])
    check('contact and assistant drafts survive all page visits', page.input_value('#contact-message') == 'A draft kept through page changes.' and page.input_value('#assistant-input') == 'A chat draft' and page.evaluate('shellProof.form === document.querySelector(".contact-form")'))
    click_view(page, 'more')
    check('More about me keeps the fan deck and omits Now', page.locator('.deck.is-fan').count() == 1 and not page.is_visible('#now'))
    click_view(page, 'projects')
    page.evaluate('window.cachedCard = document.querySelector(".project")')
    page.locator('.project-open').first.click()
    page.wait_for_url('**/?view=case&p=kepler')
    check('project links open a case study in place', page.locator('.case-name').inner_text() == 'Kepler' and page.evaluate('shellProof.origin === performance.timeOrigin'))
    page.wait_for_function('document.querySelector(".sr-status").textContent === document.title')
    check('page changes are announced to screen readers', 'Kepler' in page.locator('.sr-status').text_content())
    page.click('.case-back:visible')
    check('returning restores the same project cards', page.evaluate('cachedCard === document.querySelector(".project")'))
    page.go_back()
    page.wait_for_selector('.case-name')
    check('Back restores the case-study route', page.locator('.case-name').inner_text() == 'Kepler')
    page.go_forward()
    page.wait_for_selector('.project-open')
    page.evaluate('window.scrollTo(0, 500)')
    page.wait_for_timeout(100)
    click_view(page, 'resources')
    page.go_back()
    page.wait_for_function('document.documentElement.classList.contains("view-projects") && Math.abs(scrollY - 500) < 2')
    check('Back restores the previous scroll position', abs(page.evaluate('scrollY') - 500) < 2)
    click_view(page, 'resources')
    check('Resources lists its four groups, links opening in a new tab', page.locator('#resources .links-group:visible').count() == 4 and page.locator('#resources a.profile-link[target="_blank"]').count() == 14)
    page.click('.notch-ck')
    page.wait_for_function('document.documentElement.classList.contains("is-home")')
    check('Home restores its featured cards under the same notch', page.locator('.orbit .print:visible').count() == 5 and page.evaluate('shellProof.notch === document.querySelector(".top-nav")') and page.get_attribute('.top-nav [aria-current]', 'data-notch') == 'home')
    if SHOTS:
        page.screenshot(path=f'{SHOTS}/navigation-home.png')
    check('internal visits made no document requests', documents == [], str(documents))
    check('desktop has no JavaScript errors', not errors, str(errors))
    ctx.close()

    ctx, page, errors, _ = session(browser, reduced='no-preference')
    page.goto(BASE + '?view=case&p=ambiancy')
    page.evaluate('window.firstNotch = document.querySelector(".top-nav")')
    page.click('.notch-ck')
    page.wait_for_function("document.documentElement.classList.contains('intro-play')", timeout=2000)  # once the page curtain has covered the old page
    check('Home from a direct case-study URL replays the poster intro', page.locator('html.intro-play').count() == 1)
    page.keyboard.press('Escape')
    check('a key press skips it and the same notch is in place', not page.locator('html.intro-play').count() and page.evaluate('firstNotch === document.querySelector(".top-nav") && firstNotch.getBoundingClientRect().top >= 0'))
    check("Home's featured cards are there when entering from another page", page.locator('.orbit .print').count() == 5)
    page.evaluate('document.querySelector("#about").scrollIntoView({behavior:"instant"})')
    page.wait_for_timeout(250)
    check('navigation stays pinned near the top while scrolling', page.evaluate('firstNotch.getBoundingClientRect().top >= 12 && firstNotch.getBoundingClientRect().top <= 26'))
    page.evaluate('scrollTo({top:0,behavior:"instant"})')
    page.wait_for_timeout(250)
    check('scrolling back to the poster does not replay the intro', not page.locator('html.intro-play').count())
    ctx.close()

    # Keyboard: CK is the Home link; the page shortcuts still work.
    ctx, page, errors, _ = session(browser)
    page.goto(BASE + '?view=links')
    page.focus('.notch-ck')
    check('the page links stay visible when CK gets focus', page.evaluate("getComputedStyle(document.querySelector('.top-nav a')).width") != '0px')
    page.keyboard.press('Enter')
    page.wait_for_function('document.documentElement.classList.contains("is-home")')
    check('Enter on CK goes Home', True)
    page.keyboard.press('t')
    check('T still toggles the theme with the menu closed', page.evaluate('document.documentElement.dataset.theme') == 'light')
    page.keyboard.press('Alt+k'); page.wait_for_timeout(200)
    check('Alt+K still opens chimken', page.locator('.game[open]').count() == 1)
    page.keyboard.press('Escape')
    page.keyboard.press('3'); page.wait_for_timeout(300)
    check('the 3 shortcut opens Stack', page.is_visible('.stack-page-header'))
    ctx.close()

    for motion in ('reduce', 'no-preference'):
        ctx, page, errors, _ = session(browser, reduced=motion)
        card = page.locator('#project-thready')
        aligned = 'c => Math.abs(c.getBoundingClientRect().top - parseFloat(getComputedStyle(c).scrollMarginTop)) < 2'
        page.goto(BASE + '?view=projects#project-ambiancy')
        page.wait_for_load_state('networkidle')
        check(f'{motion}: a direct project link focuses its own title', page.locator('#project-ambiancy .project-open:focus').count())
        check(f'{motion}: the direct link keeps the card offset', page.locator('#project-ambiancy').evaluate(aligned))
        page.goto(BASE + '?view=projects#project-thready')
        page.wait_for_selector('#project-thready .project-open:focus', timeout=2500)
        page.wait_for_function("!document.getAnimations().some(a => a.id === 'page-enter')")
        check(f'{motion}: a fragment change focuses the new title', card.locator('.project-open:focus').count())
        check(f'{motion}: the fragment change keeps the card offset', card.evaluate(aligned))

        page.goto(BASE + '?view=stack')
        link = page.locator('.stack-sheet-used a[href$="#project-thready"]').last
        link.evaluate("a => a.scrollIntoView({block: 'center', behavior: 'instant'})")
        link.focus()
        stack_y = page.evaluate('scrollY')
        page.keyboard.press('Enter')
        page.wait_for_url('**/?view=projects#project-thready')
        page.wait_for_selector('.page-curtain', state='detached')
        page.wait_for_function("!document.getAnimations().some(a => a.id === 'page-enter')")
        check(f'{motion}: Enter on Stack focuses the Thready title', card.locator('.project-open:focus').count())
        check(f'{motion}: Thready clears the header', card.evaluate(aligned))
        page.keyboard.press('Tab')
        check(f'{motion}: Tab stays inside Thready', card.locator('.project-links a:focus').count())
        projects_y = page.evaluate("""() => new Promise(resolve => {
            addEventListener('scroll', () => resolve(scrollY), {once: true});
            scrollBy({top: 150, behavior: 'instant'});
        })""")
        page.go_back()
        page.wait_for_selector('.stack-sheet')
        check(f'{motion}: Back restores Stack position', stack_y > 0 and abs(page.evaluate('scrollY') - stack_y) < 2)
        page.go_forward()
        card.wait_for()
        check(f'{motion}: Forward restores the saved position over the fragment', abs(page.evaluate('scrollY') - projects_y) < 2)

        check(f'{motion}: project jumps have no page errors', not errors, str(errors))
        ctx.close()

    # Deep links and no JavaScript: nothing is left hidden.
    ctx, page, errors, _ = session(browser, reduced='no-preference')
    page.goto(BASE + '#projects')
    page.wait_for_load_state('networkidle')
    where = page.evaluate('[document.documentElement.className, Math.round(document.querySelector("#projects").getBoundingClientRect().top)]')
    check('a #section link opens there without the intro', 'intro-play' not in where[0] and -40 <= where[1] <= 120, str(where))
    page.goto(BASE + '?view=case&p=ambiancy')
    check('a case study link opens with no intro and its title visible', not page.locator('html.intro-play').count() and page.is_visible('.case-name'))
    ctx.close()
    ctx = browser.new_context(viewport={'width': 1280, 'height': 900}, java_script_enabled=False)
    page = ctx.new_page(); page.goto(BASE)
    check('without JavaScript the poster and the panels are visible', page.evaluate('getComputedStyle(document.querySelector("#hero-name")).clipPath === "none" && getComputedStyle(document.querySelector("#home .role")).opacity === "1" && getComputedStyle(document.querySelector("#about")).display !== "none"'))
    ctx.close()

    ctx, page, errors, _ = session(browser, width=390, height=844, is_mobile=True, has_touch=True)
    page.goto(BASE + '?view=links')
    page.evaluate('window.phoneNotch = document.querySelector(".top-nav")')
    for view in ('more', 'projects', 'stack', 'guestbook', 'resources'):
        click_view(page, view, phone=True)
        check(f'phone {view}: the menu closes and the notch stays mounted', not page.locator('dialog[open]').count() and page.evaluate('phoneNotch === document.querySelector(".top-nav")'))
    resources = page.locator('#resources')
    check('Resources is labelled by its visible title', resources.locator('h1#resources-heading').is_visible() and resources.get_attribute('aria-labelledby') == 'resources-heading')
    outline = resources.locator('h1, h2, h3, h4, h5, h6').evaluate_all('nodes => nodes.map(n => n.tagName)')
    check('Resources has one heading followed by its four group headings', outline == ['H1'] + ['H2'] * 4, str(outline))
    check('phone Resources notes fit their rows', resources.locator('.link-detail').evaluate_all('nodes => nodes.every(n => n.scrollWidth <= n.clientWidth && n.scrollHeight <= n.clientHeight && n.getBoundingClientRect().right <= innerWidth)'))
    page.click('.notch-ck')
    page.click('.phone-menu .nav-link[data-notch="home"]')
    page.wait_for_function('document.documentElement.classList.contains("is-home")')
    check('phone Home has no overflow and the navigation shows CK and the page links', page.evaluate('document.documentElement.scrollWidth <= innerWidth') and page.is_visible('.notch-ck') and page.is_visible('.top-nav [data-notch=projects]'))
    if SHOTS:
        page.screenshot(path=f'{SHOTS}/navigation-phone.png')
    check('phone has no JavaScript errors', not errors, str(errors))
    ctx.close()
    browser.close()
finish()
