"""Keyboard shortcuts open the pages and the "?" list; the contact form keeps a draft for the tab."""
from playwright.sync_api import sync_playwright
from common import URL, check, finish, new_page, to_bottom

with sync_playwright() as pw:
    b = pw.chromium.launch()

    ctx, p, errors = new_page(b, reduced_motion="reduce")
    p.focus(".skip-link")
    p.keyboard.press("Enter")
    p.keyboard.press("Tab")
    check("skip link bypasses the navigation", p.evaluate("document.activeElement.matches('.portrait')"))
    p.keyboard.press("2"); p.wait_for_timeout(300)
    check("2 opens the Projects page", "view=projects" in p.url, p.url)
    p.keyboard.press("5"); p.wait_for_timeout(300)
    check("5 opens More about me", "view=more" in p.url, p.url)
    p.keyboard.press("1"); p.wait_for_timeout(300)
    check("1 goes Home", "view=" not in p.url, p.url)

    p.keyboard.press("Shift+Slash"); p.wait_for_timeout(200)
    check("? opens the shortcuts list", p.eval_on_selector(".keys-dialog", "d => d.open"))
    rows = p.eval_on_selector_all(".keys-list dd", "ns => ns.map(n => n.textContent)")
    check("the list names every page", all(x in rows for x in ["Home", "Projects", "Stack", "Resources", "More about me"]), rows)
    p.keyboard.press("Escape"); p.wait_for_timeout(200)
    check("Escape closes it", not p.eval_on_selector(".keys-dialog", "d => d.open"))

    to_bottom(p)
    p.click(".footer-extras .keys-trigger"); p.wait_for_timeout(200)
    check("the footer's Shortcuts button opens it", p.eval_on_selector(".keys-dialog", "d => d.open"))
    p.click(".keys-dialog .contact-dialog-close"); p.wait_for_timeout(200)
    check("× closes it", not p.eval_on_selector(".keys-dialog", "d => d.open"))

    p.goto(URL); p.wait_for_load_state("networkidle")
    p.evaluate("document.querySelector('.contact-form').scrollIntoView({ block: 'center' }); 0")
    p.fill("#contact-name", "Ana")
    p.fill("#contact-message", "Half a thought")
    p.keyboard.press("2"); p.wait_for_timeout(200)
    check("number keys stay off while typing", "view=" not in p.url, p.url)
    p.reload(); p.wait_for_load_state("networkidle")
    check("a reload keeps the draft", p.input_value("#contact-name") == "Ana" and p.input_value("#contact-message") == "Half a thought2",
          [p.input_value("#contact-name"), p.input_value("#contact-message")])
    check("no page errors", not errors, errors)
    ctx.close()

    phone, pp, _ = new_page(b, width=390, height=844, has_touch=True, is_mobile=True)
    pp.focus(".notch-ck")
    pp.keyboard.press("Space")
    check("Space activates the phone menu button", pp.is_visible(".phone-menu[open]"))
    pp.keyboard.press("Escape")
    to_bottom(pp)
    check("no Shortcuts button on touch screens", not pp.is_visible(".footer-extras .keys-trigger"))
    phone.close()

    b.close()
finish()
