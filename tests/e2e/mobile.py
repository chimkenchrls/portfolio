"""Phone tap feedback and the rounded frame during toolbar changes."""
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright
from common import check, finish, new_page

TAPPABLE = [
    ".notch-ck", ".nav-link", ".game-trigger", ".sidebar-contact",
    ".theme-toggle", ".portrait", ".poster-actions a", ".meta a", ".discord", ".snapshots", ".about-poke", ".print", ".all", ".github-user",
    ".deck", ".terminal-link", ".terminal-input", ".terminal-run", ".terminal-chip", ".game-close", ".game-canvas",
]
CLEAR = ("rgba(0, 0, 0, 0)", "transparent")

with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx, p, errors = new_page(b, 375, 812, has_touch=True, is_mobile=True, reduced_motion="reduce")
    p.wait_for_timeout(600)
    missing, blue = [], []
    for selector in TAPPABLE:
        if p.locator(selector).count() == 0:
            missing.append(selector)
            continue
        color = p.eval_on_selector(selector, "n => getComputedStyle(n).webkitTapHighlightColor")
        if color not in CLEAR:
            blue.append(f"{selector}: {color}")
    check("every tappable element exists", not missing, str(missing))
    check("no blue tap highlight on any tappable element", not blue, "; ".join(blue))
    anything = p.evaluate("""() => [...document.querySelectorAll('a, button, input, [tabindex], label, summary')]
        .filter(n => !['rgba(0, 0, 0, 0)', 'transparent'].includes(getComputedStyle(n).webkitTapHighlightColor))
        .map(n => n.className || n.tagName).slice(0, 8)""")
    check("no interactive element at all keeps the default highlight", anything == [], str(anything))
    pressed = p.evaluate(r"""() => [...document.styleSheets].some(sheet => { try { return [...sheet.cssRules].some(r => /\(hover: none\)/.test(r.conditionText || '') && /:active/.test(r.cssText)); } catch (e) { return false; } })""")
    check("taps still give feedback (a touch-only :active style exists)", pressed)
    outline = p.evaluate("""() => [...document.styleSheets].some(sheet => { try { return [...sheet.cssRules].some(r => (r.selectorText || '').trim() === ':focus-visible' && /outline/.test(r.cssText)); } catch (e) { return false; } })""")
    check("keyboard focus outline is kept", outline)

    # Chrome emulation has no collapsing toolbar. Hold the painted heights for
    # one frame while the viewport changes, then let layout catch up.
    p.evaluate("scrollTo(0, 320)")
    for y, height in [(180, 730), (320, 812)]:
        p.evaluate("y => scrollTo(0, y)", y)
        frozen = p.locator(".frame").evaluate("""node => ['::before', '::after'].map(side =>
            `.frame${side} { height: ${getComputedStyle(node, side).height}; }`
        ).join(' ')""")
        hold = p.add_style_tag(content=frozen)
        p.set_viewport_size({"width": 375, "height": height})
        shot = Image.open(BytesIO(p.screenshot(scale="css")))
        hold.evaluate("node => node.remove()")
        edge = shot.getpixel((187, 0))
        depth = next((i for i in range(height) if shot.getpixel((187, height - 1 - i)) != edge), height)
        check(f"toolbar resize to {height}px keeps the bottom frame at 8px", depth == 8, f"{depth}px")
    check("no console errors", not errors, "; ".join(errors))
    ctx.close()

    # Fractional device pixels can expose a row of shadow at either inner edge.
    # Simulate the taller viewport used for vh while the toolbar is showing.
    ctx, p, _ = new_page(b, 432, 756, has_touch=True, is_mobile=True,
                         device_scale_factor=2.5, reduced_motion="reduce", first_visit=True)
    p.add_style_tag(content="""
        .frame { background: white; }
        .frame > * { visibility: hidden; }
        .frame::before, .frame::after { height: 652.43px; }
    """)
    shot = Image.open(BytesIO(p.screenshot(scale="device"))).convert("L")
    # Sample inside the rounded corners, retaining every physical pixel row.
    interior = shot.crop((100, 100, shot.width - 100, shot.height - 100))
    check("neither frame shadow crosses the page", interior.getextrema() == (255, 255),
          str(interior.getextrema()))
    ctx.close()
    b.close()
finish()
