"""Static case pages, query aliases and in-place navigation."""
import os
from playwright.sync_api import sync_playwright
from common import check, finish, new_page, offline_api, ALL_PROJECTS

CASE = "http://localhost:8000/?view=case&p="
SHOTS = os.environ.get("SHOTS")


def shipping_focused(page):
    return page.get_by_role("heading", name="How it ships", level=2).evaluate("""heading => {
        const box = heading.getBoundingClientRect();
        return heading === document.activeElement && heading.id === 'how-it-ships' &&
            box.top > document.querySelector('.top-nav').getBoundingClientRect().bottom &&
            box.bottom < innerHeight;
    }""")


with sync_playwright() as p:
    browser = p.chromium.launch()
    for slug in ("kepler", "ambiancy", "pakisuyo-express", "owlset", "thready", "amigo"):
        file = f"project-{slug}.html"
        url = f"https://www.kencharles.me/{file}"
        ctx = browser.new_context(reduced_motion="reduce", permissions=["clipboard-read", "clipboard-write"])
        offline_api(ctx)
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(f"http://localhost:8000/{file}")
        # The article is ready even when Chrome is still fetching the demo video.
        copy = page.get_by_role("button", name="Copy link", exact=True)
        copy.wait_for()
        check(f"{slug}: static address opens the correct article", page.evaluate("""slug => {
            const heading = document.querySelector('.case-name')?.textContent;
            return heading?.toLowerCase().replaceAll(' ', '-') === slug &&
                document.title.startsWith(heading) && !document.querySelector('html.is-home, html.intro-play');
        }""", slug))
        check(f"{slug}: canonical and copy link match", page.locator('link[rel="canonical"]').get_attribute('href') ==
              copy.get_attribute("data-copy") == url)
        copy.click()
        page.locator(".case-copy", has_text="copied!").wait_for()
        check(f"{slug}: copies the public URL", page.evaluate("navigator.clipboard.readText()") == url)
        origin = page.evaluate("performance.timeOrigin")
        page.click(".case-back")
        check(f"{slug}: returning in place clears the project preview",
              page.evaluate("performance.timeOrigin") == origin and
              page.locator('meta[property="og:image"]').get_attribute("content") == "https://www.kencharles.me/assets/og.jpg")
        check(f"{slug}: no errors", not errors, str(errors))
        ctx.close()

    for slug in ("kepler", "thready"):
        for theme in ("light", "dark"):
            ctx, page, errors = new_page(browser, url=CASE + slug, first_visit=theme == "light", reduced_motion="reduce")
            check(f"{slug}: {theme} theme loaded", page.locator("html").get_attribute("data-theme") == theme)
            parts = page.locator(".case-part")
            check(f"{slug}: each case section follows the project h1 at level 2",
                  page.locator(".case-page").get_by_role("heading", level=1).count() == 1 and
                  parts.get_by_role("heading", level=2).count() == parts.count() > 0)
            flow = page.evaluate("""() => PORTFOLIO_DATA.projects.find(project =>
                project.title === document.querySelector('.case-name').textContent).caseStudy.pipeline.flow""")
            pipeline = page.locator(".is-pipeline ol")
            steps = pipeline.get_by_role("listitem").all()
            check(f"{slug}: the ordered pipeline exposes every step name and note in sequence",
                  len(steps) == len(flow) and all(
                      node["name"] in text and node.get("note", "") in text and "↓" not in text
                      for node, text in zip(flow, [step.aria_snapshot() for step in steps])))
            check(f"{slug}: only decorative arrows separate steps",
                  pipeline.locator('.diagram-arrow[aria-hidden="true"]').count() == len(flow) - 1)
            for width in (320, 390, 1280):
                page.set_viewport_size({"width": width, "height": 844})
                name = f"{slug} {theme} {width}px"
                check(f"{name}: Built with layout", page.locator(".case-built-row").evaluate_all("""(rows, phone) =>
                    rows.length > 0 && rows.every(row => {
                        const label = row.querySelector('dt').getBoundingClientRect();
                        const tools = row.querySelector('dd').getBoundingClientRect();
                        return phone ? tools.top >= label.bottom && tools.width === row.getBoundingClientRect().width
                                     : tools.left >= label.right && tools.top === label.top;
                    })""", width < 640))
                check(f"{name}: no horizontal overflow", page.evaluate("""() =>
                    document.documentElement.scrollWidth <= innerWidth &&
                    [...document.querySelectorAll('.case, .case-built-row, .case-built dd')]
                        .every(el => el.scrollWidth <= el.clientWidth)"""))
            ctx.close()

    for width, height, name in [(1280, 900, "desktop"), (390, 844, "phone")]:
        if SHOTS:
            ctx, page, errors = new_page(browser, width, height, url=CASE + "amigo")
            page.screenshot(path=f"{SHOTS}/case-amigo-{name}.png", full_page=True)
            ctx.close()
        phone = name == "phone"
        direct = CASE + "thready#how-it-ships"
        ctx, page, errors = new_page(browser, width, height, url=direct, is_mobile=phone, has_touch=phone)
        check(f"{name}: direct shipping link focuses the heading below navigation", shipping_focused(page))
        ctx.close()
        ctx, page, errors = new_page(browser, width, height, url=CASE + "thready", is_mobile=phone, has_touch=phone)
        check(f"{name}: an article, not a card: Thready", page.locator(".project").count() == 0 and page.locator(".case-name").inner_text() == "Thready")
        check(f"{name}: role under the title", "Frontend and DevOps lead" in page.locator(".case-who").inner_text())
        check(f"{name}: four parts and Built with", page.locator(".case-part:not(.case-screens)").count() == 5 and page.locator(".case-built-row").count() >= 2)
        check(f"{name}: screenshots shown", page.locator(".case-media img").count() >= 1)
        check(f"{name}: pipeline drawn in How it ships", page.locator(".case-part .diagram-node").count() == 5)
        check(f"{name}: no source link for a private repository", page.locator(".case-page a", has_text="source").count() == 0)
        check(f"{name}: only Projects is shown", page.locator(".main .section:visible").count() == 1)
        check(f"{name}: links back", page.locator(".case-page .case-back").get_attribute("href") == "./?view=projects")
        check(f"{name}: names the next project, Thready leads to AmIgo", "AmIgo" in page.locator(".case-next").inner_text())
        check(f"{name}: legacy link shares the static address",
              page.locator(".case-copy").get_attribute("data-copy") == "https://www.kencharles.me/project-thready.html")
        jump = page.locator(".case-meta").get_by_role("link", name="How it ships", exact=True)
        jump.evaluate("a => scrollBy({top: a.getBoundingClientRect().top - 140, behavior: 'instant'})")
        before = page.evaluate("scrollY")
        if phone:
            jump.tap()
        else:
            jump.press("Enter")
        check(f"{name}: jump keeps Thready and skips the curtain",
              page.url == direct and not page.locator(".page-curtain").count())
        check(f"{name}: shipping heading receives focus below navigation", shipping_focused(page))
        page.go_back()
        check(f"{name}: Back restores the link and position",
              page.url == CASE + "thready" and jump.evaluate("a => a === document.activeElement") and
              before > 0 and abs(page.evaluate("scrollY") - before) < 2)
        page.go_forward()
        check(f"{name}: Forward returns to the shipping heading", shipping_focused(page))
        page.go_back()
        page.click(".case-next")
        page.wait_for_url("**/project-amigo.html")
        check(f"{name}: the next link opens that case study at the top", page.locator(".case-name").inner_text() == "AmIgo" and page.evaluate("scrollY") == 0)
        check(f"{name}: the last project wraps to the first", "Kepler" in page.locator(".case-next").inner_text())
        page.go_back()
        page.wait_for_url("**/?view=case&p=thready")
        check(f"{name}: no sideways scroll", page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
        check(f"{name}: no errors", not errors, str(errors))
        if SHOTS:
            page.screenshot(path=f"{SHOTS}/case-{name}.png", full_page=True)
        ctx.close()

    ctx, page, errors = new_page(browser, url=ALL_PROJECTS, reduced_motion="reduce")
    page.evaluate("PORTFOLIO_DATA.projects[0].caseStudy.ships = null")
    page.locator(".project-open").first.click()
    check("an unwritten shipping section has no jump or target",
          page.locator(".case-page").is_visible() and not page.locator(".case-jump, #how-it-ships").count())
    ctx.close()

    ctx, page, errors = new_page(browser, url=ALL_PROJECTS)
    check("cards use the short summaries, deployment notes and selected tags", page.evaluate("""() => {
        const cards = [...document.querySelectorAll('.project')];
        return cards.length === PORTFOLIO_DATA.projects.length && cards.every((card, i) => {
            const project = PORTFOLIO_DATA.projects[i];
            const tags = [...card.querySelectorAll('.tag')].map(tag => tag.textContent);
            return card.querySelector('.project-desc').textContent === project.summary &&
                   card.querySelector('.project-deployment').textContent === project.deployment &&
                   JSON.stringify(tags) === JSON.stringify(project.cardTags);
        });
    }"""))
    for card in page.locator(".project").all():
        title = card.locator(".project-title").inner_text()
        check(f"{title}: one case link on the title", card.locator("a[href^='./project-']").count() == 1 and
              card.get_by_role("link", name=f"{title} — Read case study").count() == 1)
        check(f"{title}: visible invitation", card.locator(".project-case-label", has_text="Read case study").is_visible())
    with page.expect_popup() as popup:
        page.locator(".project").first.locator(".project-links a", has_text="source").click()
    check("a card's own links still work", "github.com" in popup.value.url)
    popup.value.close()
    # Anywhere on the card that is not one of its own controls.
    page.locator(".project").first.click(position={"x": 300, "y": 110})
    page.wait_for_function("location.pathname.endsWith('/project-kepler.html') && document.querySelector('.case-name')?.textContent === 'Kepler'", timeout=3000)  # after the page curtain
    check("clicking the card opens that project's case study", page.url.endswith("/project-kepler.html") and page.locator(".case-part:not(.case-screens)").count() == 5)
    ctx.close()

    ctx, page, errors = new_page(browser, 320, 700, url=ALL_PROJECTS, first_visit=True,
                                 has_touch=True, is_mobile=True, reduced_motion="reduce")
    check("narrow phone: no horizontal overflow", page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
    # The stretched link receives taps at the visible label's coordinates.
    cue = page.locator("#project-amigo .project-case-label")
    cue.scroll_into_view_if_needed()
    box = cue.bounding_box()
    page.touchscreen.tap(box["x"] + 30, box["y"] + box["height"] / 2)
    page.wait_for_url("**/project-amigo.html")
    check("tapping the cue works even without external actions", page.locator(".case-name").inner_text() == "AmIgo")
    ctx.close()

    ctx, page, errors = new_page(browser, url=ALL_PROJECTS, reduced_motion="reduce")
    card = page.locator("#project-kepler")
    card.locator(".project-open").focus()
    page.keyboard.press("Tab")
    check("Tab moves directly to Source", card.locator(".project-links a:focus", has_text="source").count() == 1)
    page.keyboard.press("Shift+Tab")
    page.keyboard.press("Enter")
    page.wait_for_url("**/project-kepler.html")
    check("Enter opens the full description and all tags", page.evaluate("""() => {
        const project = PORTFOLIO_DATA.projects.find(p => p.title === 'Kepler');
        const tags = [...document.querySelectorAll('.case-built dd')].flatMap(row => row.textContent.split(', '));
        return document.querySelector('.case-lede').textContent === project.description &&
               project.tags.every(tag => tags.includes(tag));
    }"""))
    ctx.close()

    ctx, page, errors = new_page(browser)
    check("home covers open case studies", page.locator(".orbit .print").count() > 0 and page.locator(".orbit .print:not([href^='./project-'])").count() == 0)
    ctx.close()

    ctx, page, errors = new_page(browser, url=CASE + "nope")
    check("unknown project falls back to the full list", page.locator(".project").count() == 7 and page.locator(".case").count() == 0 and page.locator(".projects-page-header h1").inner_text() == "Projects")
    ctx.close()
    browser.close()
finish()
