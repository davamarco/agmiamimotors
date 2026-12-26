#!/usr/bin/env python3
"""Refresh static TrueReview review cards in the site HTML.

Fetches the public server-side HTML embed from TrueReview, keeps only 5-star
reviews that have text, sorts newest first, and rewrites the marked region
between <!-- TRUEREVIEW:START --> and <!-- TRUEREVIEW:END -->.

Fail-safe: any fetch/parse problem, or zero usable reviews, leaves every file
unchanged and exits 0. Standard library only.
"""
from __future__ import annotations

import datetime as dt
import html
import os
import re
import sys
import urllib.error
import urllib.request
from html.parser import HTMLParser

BUSINESS_ID = "K7vl04wv9Q"
BASE = "https://app.truereview.co/widget/reviews"
LIMIT = 50
MAX_PAGES = 10
HOME_COUNT = 12
OTHER_COUNT = 6
START = "<!-- TRUEREVIEW:START -->"
END = "<!-- TRUEREVIEW:END -->"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "AGMotorsMiami-review-sync/1.0 (+https://agmotorsmiami.com/)"


class ReviewParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.reviews: list[dict] = []
        self.cur: dict | None = None
        self.field: str | None = None
        self.depth = 0

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        cls = attrs.get("class", "")
        if tag == "article" and "truereview-review" in cls.split():
            self.cur = {"name": "", "rating": "", "date": "", "text": ""}
            self.depth = 1
            return
        if self.cur is None:
            return
        if tag == "article":
            self.depth += 1
        if tag == "span" and attrs.get("itemprop") == "name":
            self.field = "name"
        elif tag == "span" and attrs.get("itemprop") == "ratingValue":
            self.field = "rating"
        elif tag == "time":
            if attrs.get("datetime"):
                self.cur["date"] = attrs.get("datetime", "")
            self.field = None if attrs.get("datetime") else "date"
        elif tag == "p" and attrs.get("itemprop") == "reviewBody":
            self.field = "text"
        elif tag == "br" and self.field == "text":
            self.cur["text"] += "\n"

    def handle_endtag(self, tag):
        if self.cur is None:
            return
        if tag in ("span", "time", "p"):
            self.field = None
        if tag == "article":
            self.depth -= 1
            if self.depth <= 0:
                self.reviews.append(self.cur)
                self.cur = None
                self.field = None

    def handle_data(self, data):
        if self.cur is not None and self.field:
            self.cur[self.field] += data


def fetch(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        if resp.status != 200:
            raise RuntimeError(f"HTTP {resp.status} for {url}")
        raw = resp.read()
    return raw.decode("utf-8")


def load_reviews() -> list[dict]:
    found: list[dict] = []
    seen: set[tuple] = set()
    for page in range(1, MAX_PAGES + 1):
        url = f"{BASE}?business-id={BUSINESS_ID}&limit={LIMIT}&page={page}"
        body = fetch(url)
        if "truereview-reviews" not in body:
            raise RuntimeError(f"unexpected response on page {page}")
        parser = ReviewParser()
        parser.feed(body)
        parser.close()
        if not parser.reviews:
            break
        for r in parser.reviews:
            key = (r["name"].strip(), r["date"].strip(), r["text"].strip())
            if key in seen:
                continue
            seen.add(key)
            found.append(r)
    return found


def clean_text(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t]+\n", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def select(reviews: list[dict]) -> list[dict]:
    kept = []
    for i, r in enumerate(reviews):
        try:
            rating = float(r["rating"].strip())
        except ValueError:
            continue
        text = clean_text(r["text"])
        name = re.sub(r"\s+", " ", r["name"]).strip()
        date = r["date"].strip()
        if rating != 5 or not text or not name:
            continue
        try:
            parsed = dt.date.fromisoformat(date)
        except ValueError:
            continue
        kept.append({"name": name, "text": text, "date": parsed, "order": i})
    kept.sort(key=lambda r: (-r["date"].toordinal(), r["order"]))
    return kept


def fmt_date(d: dt.date) -> str:
    return f"{d.strftime('%b')} {d.day}, {d.year}"


# Keep long Google reviews from stretching every card in the swipe row.
# Full text stays in the HTML for search engines; visually it is clamped.
TEXT_STYLE = (
    ' style="display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:7;'
    'overflow:hidden;padding-right:1.6em"'
)

def card(r: dict) -> str:
    name = html.escape(r["name"], quote=True)
    body = html.escape(r["text"], quote=False).replace("\n", "<br>")
    iso = r["date"].isoformat()
    shown = html.escape(fmt_date(r["date"]))
    return (
        "<article>"
        '<span class="stars" aria-label="5 stars">★★★★★</span>'
        f"<p{TEXT_STYLE}>“{body}”</p>"
        f'<div><b>{name}</b><span>Google · <time datetime="{iso}">{shown}</time></span></div>'
        "</article>"
    )


CREDIT = (
    '<p class="truereview-credit" style="margin:18px 0 0;font-size:13px;opacity:.6">'
    '<a href="https://truereview.co/" rel="noopener" target="_blank" style="color:inherit">Reviews via TrueReview</a>'
    "</p>"
)


def region(reviews: list[dict]) -> str:
    return START + "".join(card(r) for r in reviews) + END


def targets() -> list[tuple[str, int]]:
    out = [("index.html", HOME_COUNT)]
    cars = os.path.join(ROOT, "cars")
    if os.path.isdir(cars):
        for name in sorted(os.listdir(cars)):
            if name.endswith(".html"):
                out.append((os.path.join("cars", name), OTHER_COUNT))
    exotic = "exotic-car-rental-miami.html"
    if os.path.exists(os.path.join(ROOT, exotic)):
        out.append((exotic, OTHER_COUNT))
    return out


def rewrite(path: str, new_region: str) -> bool:
    full = os.path.join(ROOT, path)
    with open(full, encoding="utf-8") as fh:
        src = fh.read()
    if src.count(START) != 1 or src.count(END) != 1:
        print(f"skip {path}: markers missing or duplicated")
        return False
    a = src.index(START)
    b = src.index(END)
    if b < a:
        print(f"skip {path}: markers out of order")
        return False
    updated = src[:a] + new_region + src[b + len(END):]
    if updated == src:
        return False
    with open(full, "w", encoding="utf-8") as fh:
        fh.write(updated)
    print(f"updated {path}")
    return True


def main() -> int:
    try:
        reviews = select(load_reviews())
    except (urllib.error.URLError, TimeoutError, RuntimeError, UnicodeError, OSError) as exc:
        print(f"TrueReview fetch failed ({exc}); leaving files unchanged")
        return 0
    if not reviews:
        print("TrueReview returned 0 usable 5-star reviews; leaving files unchanged")
        return 0
    print(f"usable 5-star reviews: {len(reviews)}")
    changed = 0
    for path, count in targets():
        full = os.path.join(ROOT, path)
        if not os.path.exists(full):
            continue
        with open(full, encoding="utf-8") as fh:
            if START not in fh.read():
                continue
        if rewrite(path, region(reviews[:count])):
            changed += 1
    print(f"files changed: {changed}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
