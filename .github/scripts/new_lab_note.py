"""Add a stub "Notes from the lab" entry for a machine you just started.

Creates writeups/<slug>.html from a small stub layout and adds a card to the
top of the lab list in index.html. Stubs hold only name, OS, difficulty, date
and status, so nothing about an active machine's solution goes public.
"""
import datetime
import html
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ANCHOR = '<div class="writeup-list">'
DIFF_CLASS = {"easy": "diff-easy", "medium": "diff-medium", "hard": "diff-hard", "insane": "diff-hard"}


def slugify(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "machine"


def main():
    name = os.environ.get("MACHINE_NAME", "").strip()
    if not name:
        sys.exit("Machine name is empty.")
    os_name = os.environ.get("MACHINE_OS", "Linux").strip()
    difficulty = os.environ.get("MACHINE_DIFFICULTY", "Easy").strip()
    platform = os.environ.get("MACHINE_PLATFORM", "HTB").strip()
    today = datetime.date.today()
    date_txt = today.strftime("%-d %B %Y")

    slug = slugify(name)
    page = ROOT / "writeups" / f"{slug}.html"
    if page.exists():
        print(f"{page.name} already exists, nothing to do.")
        return

    e = html.escape
    diff_cls = DIFF_CLASS.get(difficulty.lower(), "diff-medium")
    page.write_text(f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{e(name)} | Notes from the lab</title>
  <link rel="stylesheet" href="../assets/style.css">
</head>
<body>
  <header class="nav">
    <a class="brand" href="../index.html"><span class="brand-mark">◈</span> Nunes</a>
  </header>

  <article class="article">
    <a class="back" href="../index.html#labs">← Back to all write-ups</a>
    <h1>{e(name)}</h1>
    <div class="meta">
      <span class="platform">{e(platform)}</span>
      <span class="diff {diff_cls}">{e(difficulty)}</span>
      <span class="tl-date">{e(os_name)}</span>
      <span class="tl-date">Started {date_txt}</span>
      <span class="pill pill-progress">In progress</span>
    </div>

    <div class="callout">I'm working on this one right now. The full write-up goes up once the machine retires,
      because Hack The Box asks that active machines stay spoiler free.</div>
  </article>
</body>
</html>
""", encoding="utf-8")

    index = ROOT / "index.html"
    text = index.read_text(encoding="utf-8")
    if ANCHOR not in text:
        sys.exit("Could not find the lab list in index.html.")
    card = f"""
        <a class="writeup" href="writeups/{slug}.html">
          <span class="platform">{e(platform)}</span>
          <div class="writeup-body">
            <h3>{e(name)}</h3>
            <p>{e(os_name)} machine, started {date_txt}. Write-up coming once it retires.</p>
          </div>
          <span class="diff {diff_cls}">{e(difficulty)}</span>
        </a>"""
    index.write_text(text.replace(ANCHOR, ANCHOR + card, 1), encoding="utf-8")
    print(f"Added {page.name} and a card in index.html.")


if __name__ == "__main__":
    main()
