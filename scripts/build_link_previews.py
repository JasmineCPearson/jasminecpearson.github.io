#!/usr/bin/env python3
"""Build assets/data/link-previews.json for the hover link previews.

Finds every outside link in the site's pages, fetches each page once, and
saves its title, description, and preview image (from Open Graph tags).
The site reads that file to show a card when you hover a link.

Run it from the repo root after adding or changing links:

    python3 scripts/build_link_previews.py

Some sites block automated requests (WSJ, Amazon, LinkedIn). For those, add
or fix an entry by hand in scripts/link_preview_overrides.json; overrides
always win over what was fetched.
"""
import glob
import json
import os
import re
import sys
import urllib.request
from html import unescape
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "data", "link-previews.json")
OVERRIDES = os.path.join(ROOT, "scripts", "link_preview_overrides.json")

# Links that never get a preview (footer, social icons, etc.)
SKIP_HOSTS = {"pages.github.com", "cdn.jsdelivr.net"}
SKIP_URLS = {
    "https://github.com/JasmineCPearson",
    "https://www.linkedin.com/in/jasmine-chase-pearson/",
}

UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")


class LinkCollector(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = set()

    def handle_starttag(self, tag, attrs):
        if tag != "a":
            return
        href = dict(attrs).get("href") or ""
        if href.startswith(("http://", "https://")):
            self.links.add(unescape(href))


class MetaParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.meta = {}
        self.title = ""
        self._in_title = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta":
            key = (a.get("property") or a.get("name") or "").lower()
            if key and a.get("content") and key not in self.meta:
                self.meta[key] = a["content"].strip()
        elif tag == "title":
            self._in_title = True

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False

    def handle_data(self, data):
        if self._in_title:
            self.title += data


def collect_links():
    links = set()
    for path in glob.glob(os.path.join(ROOT, "**", "*.html"), recursive=True):
        p = LinkCollector()
        with open(path, encoding="utf-8") as f:
            p.feed(f.read())
        links |= p.links
    return sorted(
        u for u in links
        if urlsplit(u).hostname not in SKIP_HOSTS and u not in SKIP_URLS
    )


def clean(text, limit):
    text = re.sub(r"\s+", " ", unescape(text or "")).strip()
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "en-US"})
    with urllib.request.urlopen(req, timeout=20) as r:
        final = r.geturl()
        raw = r.read(1_500_000)
        charset = r.headers.get_content_charset() or "utf-8"
    p = MetaParser()
    p.feed(raw.decode(charset, "replace"))
    m = p.meta
    title = m.get("og:title") or m.get("twitter:title") or p.title
    desc = m.get("og:description") or m.get("twitter:description") or m.get("description")
    image = m.get("og:image") or m.get("og:image:url") or m.get("twitter:image")
    site = m.get("og:site_name") or urlsplit(final).hostname.removeprefix("www.")
    entry = {"title": clean(title, 110), "description": clean(desc, 220), "site": clean(site, 40)}
    if image:
        image = urljoin(final, image.strip())
        if image.startswith("https://"):
            entry["image"] = image
    return entry


def main():
    overrides = {}
    if os.path.exists(OVERRIDES):
        with open(OVERRIDES, encoding="utf-8") as f:
            overrides = json.load(f)

    previews, failed = {}, []
    for url in collect_links():
        try:
            entry = fetch(url)
            if not entry["title"]:
                raise ValueError("no title found")
        except Exception as e:  # noqa: BLE001 - report and keep going
            entry = None
            failed.append((url, str(e)[:80]))
        if url in overrides:
            entry = {**(entry or {}), **overrides[url]}
        if entry and entry.get("title"):
            previews[url] = entry
            print(f"ok    {url}")

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(previews, f, indent=2, ensure_ascii=False)
        f.write("\n")

    print(f"\nSaved {len(previews)} previews to {os.path.relpath(OUT, ROOT)}")
    missing = [(u, e) for u, e in failed if u not in previews]
    if missing:
        print("No preview (add these to scripts/link_preview_overrides.json if you want one):")
        for u, e in missing:
            print(f"  {u}  [{e}]")
    return 0


if __name__ == "__main__":
    sys.exit(main())
