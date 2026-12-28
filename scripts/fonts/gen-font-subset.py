#!/usr/bin/env python3
"""Collect the glyph set actually used by this game and build subset
Noto Serif SC woff2 files (weights 500/700/900) from the upstream variable font.

Reproducible: run `python3 scripts/fonts/gen-font-subset.py` to regenerate
scripts/fonts/chars.txt and public/fonts/noto-serif-sc-{500,700,900}.woff2.

Usage:
  python3 scripts/fonts/gen-font-subset.py [--download] [--keep-tmp]

Sources: every non-ASCII character in src/**/*.{ts,tsx,css} and index.html
(unicode escapes decoded), ASCII printable 0x20-0x7E, plus the EXTRAS list.
"""
import argparse, json, re, subprocess, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "public" / "fonts"
CHARS_FILE = ROOT / "scripts" / "fonts" / "chars.txt"
VARIABLE_URL = (
    "https://raw.githubusercontent.com/google/fonts/main/"
    "ofl/notoserifsc/NotoSerifSC%5Bwght%5D.ttf"
)
VARIABLE_TTF = ROOT / "tmp-fonts" / "NotoSerifSC[wght].ttf"
WEIGHTS = (500, 700, 900)

# Symbols / punctuation the UI can emit even if not literally in source
# (suits, hearts, bullets, arrows, fullwidth forms, common CJK punctuation).
EXTRAS = (
    "♠♥♣♦♡●◆◇★☆→·：；，、。！？（）、【】「」『』…—～＋－×÷≥≤％＃＆＠"
    "♠♥♣♦♡●◆◇★☆→·：；，、。！？（）、【】「」『』…—～＋－×÷≥≤％＃＆＠"
    "°−≈≤─◆✓✕↵’‘“”«»‹›±‰↑↓←↔↕①②③④⑤⑥⑦⑧⑨"
    "ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ"
    "０１２３４５６７８９．，－＋／＊％＝＜＞＠＃＆＿"
    "、。・〃々〆〇〄〆〸〼〽〾〿"
    "　"
)

def collect_chars():
    chars = set(chr(c) for c in range(0x20, 0x7F))  # ASCII printable
    files = sorted((ROOT / "src").rglob("*"))
    files = [f for f in files if f.suffix in {".ts", ".tsx", ".css"}]
    if (ROOT / "index.html").exists():
        files.append(ROOT / "index.html")
    for f in files:
        text = f.read_text(encoding="utf-8", errors="ignore")
        # Decode \uXXXX / \u{...} escapes so escaped glyphs are included.
        text = re.sub(r"\\u\{([0-9a-fA-F]+)\}", lambda m: chr(int(m.group(1), 16)), text)
        text = re.sub(r"\\u([0-9a-fA-F]{4})", lambda m: chr(int(m.group(1), 16)), text)
        for ch in text:
            if ord(ch) > 0x7E:
                chars.add(ch)
    chars.update(EXTRAS)
    return sorted(chars, key=ord)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--download", action="store_true", help="fetch variable TTF (default if missing)")
    ap.add_argument("--keep-tmp", action="store_true", help="keep instantiated TTFs")
    args = ap.parse_args()

    chars = collect_chars()
    CHARS_FILE.parent.mkdir(parents=True, exist_ok=True)
    CHARS_FILE.write_text("".join(chars) + "\n", encoding="utf-8")
    print(f"charset: {len(chars)} glyphs -> {CHARS_FILE.relative_to(ROOT)}")
    print(f"  CJK: {sum(1 for c in chars if 0x4E00 <= ord(c) <= 0x9FFF)}, "
          f"non-ASCII total: {sum(1 for c in chars if ord(c) > 0x7E)}")

    if not VARIABLE_TTF.exists() or args.download:
        VARIABLE_TTF.parent.mkdir(parents=True, exist_ok=True)
        print(f"downloading {VARIABLE_URL}")
        urllib.request.urlretrieve(VARIABLE_URL, VARIABLE_TTF)
    print(f"variable font: {VARIABLE_TTF} ({VARIABLE_TTF.stat().st_size/1024:.0f} KiB)")

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    total = 0
    for w in WEIGHTS:
        inst = ROOT / "tmp-fonts" / f"NotoSerifSC-{w}.ttf"
        out = OUT_DIR / f"noto-serif-sc-{w}.woff2"
        print(f"instancing wght={w} ...")
        subprocess.run([sys.executable, "-m", "fontTools.varLib.instancer",
                        str(VARIABLE_TTF), f"wght={w}", "-o", str(inst)],
                       check=True)
        print(f"subset wght={w} -> {out.name} ...")
        subprocess.run([
            sys.executable, "-m", "fontTools.subset", str(inst),
            f"--text-file={CHARS_FILE}",
            f"--output-file={out}",
            "--flavor=woff2",
            "--layout-features=kern,liga",
            "--no-hinting",
            "--desubroutinize",
            "--name-IDs=*",
            "--glyph-names",
            "--notdef-outline",
        ], check=True)
        size = out.stat().st_size
        total += size
        print(f"  {out.name}: {size} bytes ({size/1024:.1f} KiB)")
        if not args.keep_tmp:
            inst.unlink(missing_ok=True)
    print(f"TOTAL: {total} bytes ({total/1024:.1f} KiB, limit 1048576)")
    if total > 1024 * 1024:
        print("WARNING: over 1 MiB hard limit!", file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    main()
