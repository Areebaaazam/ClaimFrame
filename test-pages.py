"""Replay the exact Pages candidate in real Chromium at desktop/mobile widths."""
import argparse
from playwright.sync_api import sync_playwright, expect
parser=argparse.ArgumentParser()
parser.add_argument("--url",required=True)
args=parser.parse_args()
with sync_playwright() as p:
    browser=p.chromium.launch(args=["--no-sandbox"])
    for width in (1440,390):
        page=browser.new_page(viewport={"width":width,"height":900},accept_downloads=True)
        errors=[]; external=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.on("console",lambda m: errors.append(m.text) if m.type=="error" else None)
        page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(args.url) else (external.append(route.request.url),route.abort()))
        page.goto(args.url,wait_until="networkidle")
        expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).to_have_attribute("content",__import__("re").compile("default-src 'none'"))
        expect(page.locator("#paper-fields fieldset")).to_have_count(1)
        page.locator("#research-claim").fill("Image models struggle with spatial relationships.")
        page.locator("#research-aspects").fill("Spatial relationships")
        page.locator('[data-field="title"]').fill("<b>Literal paper title</b>")
        page.locator('[data-field="url"]').fill("https://example.org/paper")
        page.locator('[data-field="benchmark"]').fill("Test benchmark")
        page.locator('[data-field="excerpt"]').fill("The experiment reports spatial relationships were wrong on several task instances.")
        page.get_by_role("button",name="Find relevant passages").click()
        expect(page.locator("#workspace-stage-1")).to_be_visible()
        expect(page.locator("#review-sources summary")).to_have_text("<b>Literal paper title</b>")
        expect(page.locator("#review-sources summary b")).to_have_count(0)
        page.locator("#review-sources select").select_option("supports")
        page.locator("#begin-stress").click()
        expect(page.locator("#workspace-stage-2")).to_be_visible()
        expect(page.locator("#own-metrics")).to_contain_text("1 / 1")
        page.locator("#own-groups button").click()
        expect(page.locator("#own-metrics")).to_contain_text("0 / 1")
        page.locator("#own-restore").click()
        expect(page.locator("#own-metrics")).to_contain_text("1 / 1")
        with page.expect_download() as event:
            page.locator("#own-report").click()
        assert event.value.suggested_filename=="claimframe-report.txt"
        from pathlib import Path
        data=Path(event.value.path()).read_text(encoding="utf-8")
        assert "Test benchmark" in data
        assert not errors,errors
        assert not external,external
        print(f"PASS {width}px: strict CSP, literal text escaping, analyze, review, exclude, restore, download, no external requests or JS errors")
        page.close()
    browser.close()
