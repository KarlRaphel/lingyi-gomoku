import os
import subprocess
import time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "tmp-screenshots")
os.makedirs(OUT, exist_ok=True)

PORT = 4179
URL = f"http://127.0.0.1:{PORT}/gomoku/"


def get_board_box(page, label: str):
    box = page.locator(".board-surface").bounding_box()
    assert box is not None, f"{label}: board missing"
    diff = abs(box["width"] - box["height"])
    assert diff <= 2.5, f"{label}: board not square! {box['width']}x{box['height']}"
    return box


def shoot_viewport(browser, name: str, w: int, h: int, scheme: str, filename: str, place_moves=True):
    ctx = browser.new_context(viewport={"width": w, "height": h}, color_scheme=scheme)
    page = ctx.new_page()
    errs = []
    page.on("pageerror", lambda err: errs.append(f"{name} pageerror: {err}"))
    page.on("console", lambda msg: errs.append(f"{name} console.error: {msg.text}") if msg.type == "error" else None)

    page.goto(URL, wait_until="networkidle")
    page.wait_for_timeout(300)
    page.get_by_role("button", name="开始对局").click()
    page.wait_for_timeout(350)

    box = get_board_box(page, name)
    if place_moves:
        page.get_by_role("button", name="棋盘 7行 7列").click()
        page.wait_for_timeout(720)
        page.get_by_role("button", name="棋盘 7行 8列").click()
        page.wait_for_timeout(720)

    # Check nothing overflows viewport bottom/right
    hand_box = page.locator(".arena-hand").bounding_box()
    assert hand_box is not None, f"{name}: hand dock missing"
    assert hand_box["y"] + hand_box["height"] <= h + 2, f"{name}: hand dock clips bottom! {hand_box} vs h={h}"
    assert box["y"] + box["height"] <= h + 2, f"{name}: board clips bottom! {box} vs h={h}"

    pct_h = (box["height"] / h) * 100
    pct_w = (box["width"] / w) * 100
    print(f"  [{name}] {w}x{h} ({scheme}) -> board {box['width']:.0f}x{box['height']:.0f} ({pct_w:.0f}%W / {pct_h:.0f}%H), hand bottom={hand_box['y']+hand_box['height']:.0f}/{h}")
    page.screenshot(path=os.path.join(OUT, filename))
    ctx.close()
    return errs


def main():
    proc = subprocess.Popen(
        ["npx", "vite", "preview", "--port", str(PORT), "--host", "127.0.0.1", "--strictPort"],
        cwd=ROOT,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    time.sleep(2.2)

    errors = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()

            # 5 Requested Device Viewports (Light & Dark coverage)
            errors += shoot_viewport(browser, "iPhone Duo Landscape", 890, 626, "light", "v7-01-duo-land-light.png")
            errors += shoot_viewport(browser, "iPhone Duo Portrait", 626, 890, "light", "v7-02-duo-port-light.png")
            errors += shoot_viewport(browser, "Desktop 16:9", 1440, 810, "dark", "v7-03-desktop-16x9-dark.png")
            errors += shoot_viewport(browser, "Xiaomi 18 Landscape", 812, 373, "dark", "v7-04-xiaomi-land-dark.png")
            errors += shoot_viewport(browser, "Xiaomi 18 Portrait", 373, 812, "dark", "v7-05-xiaomi-port-dark.png")

            # Rotation Persistence Test (Duo 890x626 <-> 626x890 x 4 cycles)
            ctx = browser.new_context(viewport={"width": 890, "height": 626}, color_scheme="light")
            page = ctx.new_page()
            page.on("pageerror", lambda err: errors.append(f"rot: {err}"))
            page.goto(URL, wait_until="networkidle")
            page.get_by_role("button", name="开始对局").click()
            page.wait_for_timeout(350)
            page.evaluate("document.querySelector('.board-surface').dataset.persistTag = 'alive'")

            b_land = get_board_box(page, "Rot land #1")
            page.set_viewport_size({"width": 626, "height": 890})
            page.wait_for_timeout(320)
            b_port = get_board_box(page, "Rot port #1")

            for i in range(2, 4):
                page.set_viewport_size({"width": 890, "height": 626})
                page.wait_for_timeout(300)
                cur_l = get_board_box(page, f"Rot land #{i}")
                assert abs(cur_l["width"] - b_land["width"]) <= 2.0, f"Landscape drift: {b_land} vs {cur_l}"
                page.set_viewport_size({"width": 626, "height": 890})
                page.wait_for_timeout(300)
                cur_p = get_board_box(page, f"Rot port #{i}")
                assert abs(cur_p["width"] - b_port["width"]) <= 2.0, f"Portrait drift: {b_port} vs {cur_p}"

            assert page.evaluate("document.querySelector('.board-surface')?.dataset.persistTag") == "alive", "Board unmounted on rotate!"
            print(f"  [Rotation] Persistent board verified OK (land={b_land['width']:.0f}px vs old 430px, port={b_port['width']:.0f}px)")
            ctx.close()

            browser.close()
    finally:
        proc.terminate()
        proc.wait(timeout=5)

    if errors:
        print("ERRORS FOUND:")
        for e in errors:
            print(" ", e)
        raise SystemExit(1)
    print("ALL V7 5-VIEWPORT E2E CHECKS PASSED WITH ZERO ERRORS")


if __name__ == "__main__":
    main()
