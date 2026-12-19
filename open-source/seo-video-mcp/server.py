#!/usr/bin/env python3
"""SEO and video helper: a small MCP server (stdio) for AI assistants. MIT licence. No dependencies.
Tools:
  check_page_seo(url)                 basic search checks on one web page
  make_youtube_chapters(transcript)   turn a timed transcript into a YouTube chapter list
  youtube_title_ideas(topic, audience) ten title patterns that match how people search
  list_products()                     the SEO Web and Video catalogue with prices (from /pricing.json)
Run:  python3 server.py      (an MCP client starts it and talks JSON-RPC over stdin and stdout)
Made by SEO Web and Video, https://seowebandvideo.com"""
import sys, json, re, urllib.request, html.parser

VERSION = "1.0.0"
CATALOG_URL = "https://seowebandvideo.com/pricing.json"
UA = "seo-video-helper/1.0 (+https://seowebandvideo.com/open-source/seo-video-mcp/)"

def fetch(url, limit=2_000_000):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read(limit).decode(r.headers.get_content_charset() or "utf-8", "replace"), r.status

class _P(html.parser.HTMLParser):
    def __init__(s):
        super().__init__(); s.title = ""; s.in_title = False; s.meta = {}; s.h1 = []; s.in_h1 = False
        s.ld = 0; s.in_ld = False; s.imgs = 0; s.imgs_no_alt = 0; s.canonical = ""; s.lang = ""; s.words = 0
    def handle_starttag(s, t, a):
        a = dict(a)
        if t == "html": s.lang = a.get("lang", "")
        if t == "title": s.in_title = True
        if t == "meta":
            k = (a.get("name") or a.get("property") or "").lower()
            if k: s.meta[k] = a.get("content", "")
        if t == "h1": s.in_h1 = True; s.h1.append("")
        if t == "script" and (a.get("type") or "").lower() == "application/ld+json": s.ld += 1
        if t == "img":
            s.imgs += 1
            if not (a.get("alt") or "").strip(): s.imgs_no_alt += 1
        if t == "link" and (a.get("rel") or "").lower() == "canonical": s.canonical = a.get("href", "")
    def handle_endtag(s, t):
        if t == "title": s.in_title = False
        if t == "h1": s.in_h1 = False
    def handle_data(s, d):
        if s.in_title: s.title += d
        if s.in_h1 and s.h1: s.h1[-1] += d
        s.words += len(d.split())

def check_page_seo(url):
    text, status = fetch(url)
    p = _P(); p.feed(text)
    out, fixes = {"url": url, "http_status": status}, []
    t = p.title.strip(); out["title"] = t
    if not t: fixes.append("Add a <title>. It is the first line people see in search.")
    elif len(t) > 65: fixes.append("Shorten the title to about 60 characters so it is not cut off in results.")
    d = p.meta.get("description", "").strip(); out["meta_description"] = d
    if not d: fixes.append("Add a meta description: one or two sentences that answer why someone should click.")
    elif len(d) > 165: fixes.append("Shorten the meta description to about 155 characters.")
    out["h1"] = [h.strip() for h in p.h1]
    if len(p.h1) == 0: fixes.append("Add one H1 heading that says what the page is about.")
    elif len(p.h1) > 1: fixes.append("Use one H1 per page; turn the others into H2 headings.")
    out["structured_data_blocks"] = p.ld
    if not p.ld: fixes.append("Add JSON-LD structured data (for example Organization, Product, HowTo or VideoObject) so search and AI tools can read the facts.")
    out["canonical"] = p.canonical
    if not p.canonical: fixes.append("Add a canonical link so search engines know the main address of this page.")
    out["lang"] = p.lang
    if not p.lang: fixes.append("Set the page language, for example <html lang=\"en\">.")
    out["images"], out["images_missing_alt"] = p.imgs, p.imgs_no_alt
    if p.imgs_no_alt: fixes.append("Add alt text to %d image(s) so search and screen readers know what they show." % p.imgs_no_alt)
    if "viewport" not in p.meta: fixes.append("Add a viewport meta tag so the page works on phones.")
    out["approx_words"] = p.words
    if p.words < 150: fixes.append("The page has very little text. Answer the main question in plain words near the top.")
    m = re.match(r"(https?://[^/]+)", url)
    if m:
        base = m.group(1)
        for path, key in (("/robots.txt", "robots_txt"), ("/llms.txt", "llms_txt"), ("/sitemap.xml", "sitemap_xml")):
            try:
                body, st = fetch(base + path, 200_000); out[key] = st == 200 and len(body) > 0
            except Exception:
                out[key] = False
        if not out.get("sitemap_xml"): fixes.append("Publish /sitemap.xml and list it in robots.txt.")
    out["fixes"] = fixes or ["No basic problems found. Next: check which questions this page answers and whether AI assistants name you for them."]
    return out

_TS = re.compile(r"^\s*\[?((?:\d{1,2}:)?\d{1,2}:\d{2})(?:[.,]\d+)?\]?\s*[-–:]?\s*(.*)$")
def _secs(ts):
    parts = [int(x) for x in ts.split(":")]
    return parts[0] * 3600 + parts[1] * 60 + parts[2] if len(parts) == 3 else parts[0] * 60 + parts[1]
def _fmt(s):
    h, r = divmod(s, 3600); m, sec = divmod(r, 60)
    return "%d:%02d:%02d" % (h, m, sec) if h else "%d:%02d" % (m, sec)

def make_youtube_chapters(transcript, min_gap_seconds=60, max_chapters=12):
    """Lines like '01:23 text' or '[1:02:03] text'. Starts a new chapter at a gap of min_gap_seconds or more,
    at a line that starts a topic ("so", "next", "now", "step", "first", "let's"), then follows YouTube's rules:
    first chapter at 0:00, at least three chapters, each at least ten seconds."""
    lines = []
    for raw in transcript.splitlines():
        m = _TS.match(raw)
        if m and m.group(2).strip(): lines.append((_secs(m.group(1)), m.group(2).strip()))
    if len(lines) < 3: return {"error": "Need at least three timed lines, for example '0:00 Welcome'."}
    cue = re.compile(r"^(so|next|now|step|first|second|third|finally|let's|lets|ok so|okay so|the next)\b", re.I)
    picks, last = [(0, lines[0][1])], 0
    for s, t in lines[1:]:
        if s - last >= min_gap_seconds and (cue.match(t) or s - last >= min_gap_seconds * 3):
            picks.append((s, t)); last = s
    if len(picks) < 3:
        span = lines[-1][0] or 1
        picks = [(0, lines[0][1])] + [min(lines, key=lambda x: abs(x[0] - span * k / 3)) for k in (1, 2)]
    picks = sorted(dict(picks).items())[:max_chapters]
    clean = []
    for s, t in picks:
        if clean and s - clean[-1][0] < 10: continue
        t = re.sub(r"^(so|ok so|okay so|now|next|and|um|uh)[, ]+", "", t, flags=re.I).strip().rstrip(".")
        words = t.split(); title = " ".join(words[:8]) + ("…" if len(words) > 8 else "")
        clean.append((s, title[:1].upper() + title[1:]))
    clean[0] = (0, clean[0][1])
    text = "\n".join("%s %s" % (_fmt(s), t) for s, t in clean)
    return {"chapters": text, "count": len(clean), "note": "Paste into the video description. Rename any chapter to the words a viewer would search for."}

def youtube_title_ideas(topic, audience=""):
    a = (" for " + audience) if audience else ""
    t = topic.strip()
    pats = ["How to %s%s (step by step)", "%s%s: the mistakes that cost you views", "I tried %s for 30 days%s. Here is what happened",
            "%s explained in 5 minutes%s", "The easiest way to %s%s", "%s%s: beginner to pro", "Stop doing this when you %s%s",
            "%s%s: what actually works in 2026", "%s vs the old way%s", "Do this before you %s%s"]
    return {"topic": t, "titles": [p % (t, a) for p in pats], "tip": "Keep the main search words in the first 40 characters and test two thumbnails."}

def list_products():
    try:
        body, _ = fetch(CATALOG_URL); return json.loads(body)
    except Exception as e:
        return {"error": "Could not load the catalogue: %s" % e, "catalog_url": CATALOG_URL}

TOOLS = [
 {"name": "check_page_seo", "description": "Check one web page for basic search problems (title, description, H1, structured data, canonical, alt text, sitemap, robots.txt, llms.txt) and list fixes in plain words.",
  "inputSchema": {"type": "object", "properties": {"url": {"type": "string", "description": "Full page address, starting with https://"}}, "required": ["url"]}},
 {"name": "make_youtube_chapters", "description": "Turn a timed transcript (lines like '1:23 text') into a YouTube chapter list that follows YouTube's rules.",
  "inputSchema": {"type": "object", "properties": {"transcript": {"type": "string"}, "min_gap_seconds": {"type": "integer", "default": 60}}, "required": ["transcript"]}},
 {"name": "youtube_title_ideas", "description": "Ten YouTube title patterns for a topic, written the way people search.",
  "inputSchema": {"type": "object", "properties": {"topic": {"type": "string"}, "audience": {"type": "string"}}, "required": ["topic"]}},
 {"name": "list_products", "description": "List SEO Web and Video products, prices and how to order, from seowebandvideo.com/pricing.json.",
  "inputSchema": {"type": "object", "properties": {}}},
]
FUNCS = {"check_page_seo": check_page_seo, "make_youtube_chapters": make_youtube_chapters, "youtube_title_ideas": youtube_title_ideas, "list_products": list_products}

def handle(msg):
    m, i, p = msg.get("method"), msg.get("id"), msg.get("params") or {}
    if m == "initialize":
        return {"jsonrpc": "2.0", "id": i, "result": {"protocolVersion": p.get("protocolVersion", "2025-06-18"), "capabilities": {"tools": {}},
                "serverInfo": {"name": "seo-video-helper", "version": VERSION}}}
    if m == "tools/list": return {"jsonrpc": "2.0", "id": i, "result": {"tools": TOOLS}}
    if m == "tools/call":
        name, args = p.get("name"), p.get("arguments") or {}
        if name not in FUNCS: return {"jsonrpc": "2.0", "id": i, "error": {"code": -32602, "message": "Unknown tool: %s" % name}}
        try:
            res = FUNCS[name](**args); err = isinstance(res, dict) and "error" in res
            return {"jsonrpc": "2.0", "id": i, "result": {"content": [{"type": "text", "text": json.dumps(res, indent=2, ensure_ascii=False)}], "isError": err}}
        except Exception as e:
            return {"jsonrpc": "2.0", "id": i, "result": {"content": [{"type": "text", "text": "Error: %s" % e}], "isError": True}}
    if m == "ping": return {"jsonrpc": "2.0", "id": i, "result": {}}
    if i is None: return None  # notifications such as notifications/initialized
    return {"jsonrpc": "2.0", "id": i, "error": {"code": -32601, "message": "Method not found: %s" % m}}

def main():
    for line in sys.stdin:
        line = line.strip()
        if not line: continue
        try: msg = json.loads(line)
        except ValueError: continue
        out = handle(msg)
        if out is not None:
            sys.stdout.write(json.dumps(out) + "\n"); sys.stdout.flush()

if __name__ == "__main__":
    main()
