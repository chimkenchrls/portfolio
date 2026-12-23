"""Homepage gallery, keyboard access, reverse scrolling and the static layout."""
from playwright.sync_api import sync_playwright
from common import check, finish, new_page


def seek(page, progress):
    page.evaluate("""t => {
      const gallery = document.querySelector('#projects');
      const distance = gallery.offsetHeight - gallery.querySelector('.pinned').offsetHeight;
      scrollTo({top: scrollY + gallery.getBoundingClientRect().top + distance * t, behavior: 'instant'});
      return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))));
    }""", progress)


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width, height in [(1280, 800), (375, 667)]:
        phone = width < 640
        ctx, p, errors = new_page(browser, width, height, is_mobile=phone, has_touch=phone, first_visit=phone)
        check(f"{width}: About shows the full bio", p.inner_text(".bio p") == p.evaluate("PORTFOLIO_DATA.profile.bio"))
        photos = p.locator(".snapshots img")
        before = photos.last.get_attribute("src")
        p.click(".snapshots")
        check(f"{width}: advancing the photos rotates the deck", photos.first.get_attribute("src") == before)
        seek(p, 0)
        check(f"{width}: the heading appears before the covers", p.is_visible(".gallery-heading h2") and p.evaluate("getComputedStyle(document.querySelector('.orbit')).opacity") == "0")
        prints = p.locator(".orbit .print")
        count = prints.count()
        check(f"{width}: five covers with descriptions", count == 5 and all(prints.locator("span").all_text_contents()))
        for i in [*range(count), 0]:
            seek(p, .16 + .84 * i / (count - 1))
            link = prints.nth(i)
            centered = link.evaluate("""a => {
              const r = a.getBoundingClientRect();
              return Math.abs(r.left + r.width/2 - innerWidth/2) < 2 &&
                a.contains(document.elementFromPoint(innerWidth/2, r.top + r.height/2));
            }""")
            check(f"{width}: cover {i+1} is centered and clickable", centered)
            check(f"{width}: cover {i+1} matches the caption and case link",
                  p.inner_text(".caption strong") == link.locator("strong").text_content() and
                  link.evaluate("a => a.href === document.querySelector('.caption').href"))
        check(f"{width}: All projects follows the caption on screen", p.locator(".all").evaluate("""a => {
            const r = a.getBoundingClientRect();
            return r.top >= document.querySelector('.caption').getBoundingClientRect().bottom && r.bottom <= innerHeight;
        }"""))
        seek(p, 0)
        check(f"{width}: scrolling back restores the title", p.evaluate("getComputedStyle(document.querySelector('.orbit')).opacity") == "0")
        if not phone:
            p.focus(".snapshots")
            for i in range(count):
                p.keyboard.press("Tab")
                check(f"Tab reaches project {i+1}", prints.nth(i).evaluate("a => a === document.activeElement"))
                if not prints.nth(i).evaluate("a => a === document.activeElement"):
                    break
                p.wait_for_function("document.activeElement.href === document.querySelector('.caption').href")
            if prints.last.evaluate("a => a === document.activeElement"):
                for key, target in [("ArrowRight", prints.first), ("ArrowLeft", prints.last)]:
                    p.keyboard.press(key)
                    check(f"{key} moves focus and the case link together", target.evaluate(
                        "a => a === document.activeElement && a.href === document.querySelector('.caption').href"))
                p.keyboard.press("Enter")
                p.wait_for_selector(".case-name")
                check("Enter opens the focused case study", p.url == prints.last.evaluate("a => a.href"))
                p.go_back()
                p.wait_for_selector(".pinned")
        p.emulate_media(reduced_motion="reduce")
        p.wait_for_function("getComputedStyle(document.querySelector('.orbit')).display === 'grid'")
        check(f"{width}: the static layout shows every print and its text", p.locator(".print:visible strong:visible").count() == count and p.is_visible(".all"))
        check(f"{width}: stack and certificates remain accessible", p.is_visible("#stack") and
              p.locator(".proof > :visible").count() == p.evaluate("PORTFOLIO_DATA.certifications.length"))
        certificates = p.locator(".proof button[data-certificate]")
        certificates.first.scroll_into_view_if_needed()
        check(f"{width}: every certificate previews its own document", certificates.evaluate_all("""async buttons =>
            (await Promise.all(buttons.map(async button => {
                const img = button.querySelector('img');
                await img.decode();
                const cert = PORTFOLIO_DATA.certifications.find(c => c.photo === button.dataset.shot);
                return Boolean(cert) && img.getAttribute('src') === (cert.thumb || cert.photo) && img.clientWidth > 0;
            }))).every(Boolean)"""))
        java = p.get_by_role("button", name="Java Fundamentals")
        java.click()
        preview = p.locator(".shot-viewer[open] img")
        check(f"{width}: Java Fundamentals opens the Oracle Academy certificate",
              preview.get_attribute("alt") == "Java Fundamentals — Oracle Academy" and
              preview.evaluate("async img => { await img.decode(); return img.naturalWidth > 0; }"))
        p.get_by_role("button", name="Next certificate").click()
        check(f"{width}: next wraps to the first certificate",
              preview.get_attribute("src") == certificates.first.get_attribute("data-shot"))
        p.keyboard.press("ArrowLeft")
        check(f"{width}: the left arrow returns to Java Fundamentals",
              preview.get_attribute("src") == java.get_attribute("data-shot"))
        preview.evaluate("async img => { await img.decode(); }")  # measure the loaded picture, not an empty one
        box = preview.bounding_box()
        y = box["y"] + box["height"] / 2
        p.mouse.move(box["x"] + box["width"] * 0.8, y)
        p.mouse.down()
        p.mouse.move(box["x"] + box["width"] * 0.2, y, steps=5)
        p.mouse.up()
        check(f"{width}: a swipe to the left steps to the next certificate and keeps the viewer open",
              p.is_visible(".shot-viewer[open]") and preview.get_attribute("src") == certificates.first.get_attribute("data-shot"))
        p.keyboard.press("ArrowLeft")
        p.keyboard.press("Escape")
        check(f"{width}: closing returns focus to the original certificate",
              java.evaluate("button => button === document.activeElement"))
        check(f"{width}: no overflow or errors", p.evaluate("document.documentElement.scrollWidth <= innerWidth") and not errors, str(errors))
        ctx.close()
    browser.close()
finish()
