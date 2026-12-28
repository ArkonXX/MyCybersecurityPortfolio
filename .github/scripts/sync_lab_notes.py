"""Build "Notes from the lab" from Nunes's Obsidian vault (SecOps Notes).

Only notes in "05 - Labs & Writeups" made from the Lab Note Template
(`template: lab-note`) whose front matter says `status: complete` are published. Everything else stays private and is never copied.

  portfolio: full   -> the whole note is published as a write-up
                       (retired machines and Starting Point only).
  portfolio: card   -> only a card + a short page (name, OS, difficulty). The default,
                       so nothing from the note body is published unless you ask for it.
  portfolio: none   -> never published, even when complete.

Other optional keys: name, OS, difficulty, platform, date, summary.
"""
import datetime
import html
import re
import shutil
import sys
from pathlib import Path

import markdown
import nh3
import yaml

SITE = Path(__file__).resolve().parents[2]
OUT = SITE / "writeups" / "lab"
START, END = "<!-- LAB-NOTES:START (auto, do not edit) -->", "<!-- LAB-NOTES:END -->"
ANCHOR = '<div class="writeup-list">'
DIFF = {"very easy": "diff-easy", "easy": "diff-easy", "medium": "diff-medium", "hard": "diff-hard", "insane": "diff-hard"}
IMAGE_EXT = {".png", ".jpg", ".jpeg", ".gif", ".webp"}
ATTRS = {**nh3.ALLOWED_ATTRIBUTES, "code": {"class"}, "th": {"align"}, "td": {"align"}}
e = html.escape


def slugify(t):
    return re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-") or "machine"


def read_note(path):
    text = path.read_text(encoding="utf-8")
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n?(.*)$", text, re.S)
    if not m:
        return None, text
    try:
        meta = yaml.safe_load(m.group(1)) or {}
    except yaml.YAMLError:
        print(f"Skipping {path.name}: its front matter could not be read.")
        return None, text
    if not isinstance(meta, dict):
        return None, text
    return {str(k).lower(): v for k, v in meta.items()}, m.group(2)


def body_to_html(body, attachments, img_out, slug):
    def embed(m):
        target = m.group(1).split("|")[0].strip()
        src = attachments / target
        if src.suffix.lower() in IMAGE_EXT and src.is_file():
            img_out.mkdir(parents=True, exist_ok=True)
            name = f"{slug}-{slugify(src.stem)}{src.suffix.lower()}"
            shutil.copyfile(src, img_out / name)
            return f"![{src.stem}](img/{name})"
        return ""  # drop non-image embeds such as raw tool output
    body = re.sub(r"!\[\[([^\]]+)\]\]", embed, body)
    body = re.sub(r"\[\[([^\]|]+)\|([^\]]+)\]\]", r"\2", body)
    body = re.sub(r"\[\[([^\]]+)\]\]", r"\1", body)
    md = markdown.Markdown(extensions=["fenced_code", "tables"], extension_configs={"tables": {"use_align_attribute": True}})
    # HTML typed in a note (an XSS payload, say) shows up as text instead of running
    md.preprocessors.deregister("html_block")
    md.inlinePatterns.deregister("html")
    return nh3.clean(md.convert(body), attributes=ATTRS)  # also drops javascript: links


def lesson(body):
    """First sentence of the note's "**For me:**" lesson, as plain text for the card."""
    m = re.search(r"\*\*For me:\*\*\s*(.+)", body)
    if not m:
        return ""
    text = re.sub(r"\s*\(`[^`]*`\)", "", m.group(1))  # drop commands in brackets
    text = re.sub(r"[*`]", "", text).strip()
    text = re.split(r"(?<=[.!?])\s", text)[0]
    return text[:1].upper() + text[1:]


def page(n, body_html):
    status = "" if n["full"] else '<span class="pill pill-progress">In progress</span>'
    content = body_html if n["full"] else (
        '<div class="callout">I\'m working on this one right now. The full write-up goes up once the machine '
        "retires, because Hack The Box asks that active machines stay spoiler free.</div>")
    date = f'<span class="tl-date">{e(n["date"])}</span>' if n["date"] else ""
    tier = f'<span class="tier">{e(n["category"])}</span>' if n["category"] else ""
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{e(n["name"])} | Notes from the lab</title>
  <link rel="stylesheet" href="../../assets/style.css">
</head>
<body>
  <header class="nav">
    <a class="brand" href="../../index.html"><span class="brand-mark">◈</span> Hugo Nunes</a>
  </header>
  <article class="article">
    <a class="back" href="../../labs.html">← Back to the side quests</a>
    <h1>{e(n["name"])}</h1>
    <div class="meta">
      <span class="platform">{e(n["platform"])}</span>
      <span class="diff {n["diff_cls"]}">{e(n["difficulty"])}</span>
      <span class="tl-date">{e(n["os"])}</span>
      {tier}
      {date}
      {status}
    </div>
    {content}
  </article>
</body>
</html>
"""


def card(n):
    if n["full"]:
        line = n["summary"] or f'{n["os"]} machine. Read how I solved it.'
    else:
        line = f'{n["os"]} machine, in progress. Write-up coming once it retires.'
    learned = lesson(n["body"]) if n["full"] else ""
    tier = f'\n            <span class="tier">{e(n["category"])}</span>' if n["category"] else ""
    loot = f'\n            <p class="loot"><b>Loot</b> {e(learned)}</p>' if learned else ""
    return f"""
        <a class="writeup" data-platform="{e(n["platform"])}" data-os="{e(n["os"])}" data-difficulty="{e(n["difficulty"])}" href="writeups/lab/{n["slug"]}.html">
          <span class="platform">{e(n["platform"])} <small>{e(n["os"])}</small></span>
          <div class="writeup-body">
            <h3>{e(n["name"])}</h3>{tier}
            <p>{e(line)}</p>{loot}
          </div>
          <span class="diff {n["diff_cls"]}">{e(n["difficulty"])}</span>
        </a>"""


def main(lab_dir, attachments):
    lab_dir, attachments = Path(lab_dir), Path(attachments)
    notes = []
    for path in sorted(lab_dir.rglob("*.md")):
        meta, body = read_note(path)
        if not meta or str(meta.get("template") or "").strip().lower() != "lab-note":
            continue  # only notes made from the Lab Note Template
        if str(meta.get("status") or "").strip().lower() != "complete":
            continue
        default_name = path.parent.name if path.stem.lower() in ("main report", "report", "notes") else path.stem
        default_name = re.sub(r"(?i)^lab note\s*[-:]?\s*", "", default_name) or default_name
        name = str(meta.get("name") or default_name).strip()
        mode = str(meta.get("portfolio") or "card").strip().lower()
        if mode not in ("card", "full"):
            continue
        difficulty = str(meta.get("difficulty") or "Unrated").strip().title()
        date = meta.get("date")
        if isinstance(date, str) and "{" in date or not isinstance(date, (str, datetime.date, datetime.datetime)):
            date = None  # empty or an unexpanded template placeholder
        sort = str(date or "")
        if isinstance(date, (datetime.date, datetime.datetime)):
            date = date.strftime("%-d %B %Y")
        notes.append(dict(
            name=name, slug=slugify(name), full=mode == "full", body=body,
            os=str(meta.get("os") or "Unknown OS").strip(),
            difficulty=difficulty, diff_cls=DIFF.get(difficulty.lower(), "diff-medium"),
            platform=str(meta.get("platform") or "HTB").strip(),
            category=str(meta.get("category") or "").strip(),
            date=str(date) if date else "", summary=str(meta.get("summary") or "").strip(),
            sort=sort,
        ))

    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)
    seen = set()
    for n in notes:
        if n["slug"] in seen:
            sys.exit(f'Two notes would both be called "{n["name"]}". Give one a different "name:" in its front matter.')
        seen.add(n["slug"])
        body_html = body_to_html(n["body"], attachments, OUT / "img", n["slug"]) if n["full"] else ""
        (OUT / f'{n["slug"]}.html').write_text(page(n, body_html), encoding="utf-8")

    notes.sort(key=lambda n: n["sort"], reverse=True)
    block = START + "".join(card(n) for n in notes) + "\n        " + END
    labs = SITE / "labs.html"
    text = labs.read_text(encoding="utf-8")
    if START in text:
        text = re.sub(re.escape(START) + r".*?" + re.escape(END), lambda _: block, text, flags=re.S)
    elif ANCHOR in text:
        text = text.replace(ANCHOR, ANCHOR + "\n        " + block, 1)
    else:
        sys.exit("Could not find the lab list in labs.html.")
    labs.write_text(text, encoding="utf-8")
    print(f"Published {len(notes)} note(s): " + ", ".join(
        f'{n["name"]} ({"full" if n["full"] else "card"})' for n in notes))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
