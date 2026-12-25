"""Offline regression checks for public Pages routes. Requires Python 3.9+."""
import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree

root = Path(__file__).parent / "public"
base = "https://deepakkssingh.com/"
urls = [e.text for e in ElementTree.parse(root / "sitemap.xml").iterfind(".//{*}loc")]
assert urls and len(set(urls)) == len(urls)
robots = (root / "robots.txt").read_text()
assert f"Sitemap: {base}sitemap.xml" in robots and "Disallow: /" not in robots

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = []
        self.schema = []
        self.capture = False

    def handle_starttag(self, tag, attrs):
        info = dict(attrs)
        self.tags.append((tag, info))
        self.capture = tag == "script" and info.get("type") == "application/ld+json"

    def handle_endtag(self, tag):
        if tag == "script":
            self.capture = False

    def handle_data(self, data):
        if self.capture:
            self.schema.append(json.loads(data))

    def values(self, tag, attr, **filters):
        return [attrs.get(attr) for name, attrs in self.tags
                if name == tag and all(attrs.get(k) == v for k, v in filters.items())]

def local(url):
    path = urlsplit(url).path.lstrip("/")
    if not path or path.endswith("/"):
        path += "index.html"
    dest = root / path
    return dest if dest.suffix else dest.with_suffix(".html")

descriptions = set()
graph = {}
for url in urls:
    assert url.startswith(base), url
    doc = Page()
    doc.feed(local(url).read_text(encoding="utf-8"))
    assert doc.values("link", "href", rel="canonical") == [url], url
    assert doc.values("meta", "content", property="og:url") == [url], url
    assert len(doc.values("h1", "id")) == 1, url
    assert None not in doc.values("img", "alt"), url
    assert all("noindex" not in v.lower() for v in doc.values("meta", "content", name="robots")), url
    desc, = doc.values("meta", "content", name="description")
    assert desc and desc not in descriptions, url
    descriptions.add(desc)
    assert any(item.get("url") == url and item.get("description") == desc
               for data in doc.schema for item in data["@graph"]), url
    if url == base:
        assert any(doc.values("meta", "content", name="google-site-verification"))
    graph[url] = set()
    for tag, attrs in doc.tags:
        ref = attrs.get("src") or attrs.get("href") or attrs.get("poster")
        if not ref or ref.startswith("#"):
            continue
        target = urljoin(url, ref).split("#")[0].split("?")[0]
        if target.startswith(base):
            assert local(target).is_file(), (url, target)
            if tag == "a":
                graph[url].add(target)

reached = {base}
while True:
    found = {v for u in reached for v in graph.get(u, [])} - reached
    if not found:
        break
    reached.update(found)
assert not set(urls) - reached, set(urls) - reached
print(f"Verified {len(urls)} sitemap pages, metadata, structured data and internal links.")
