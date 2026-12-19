#!/usr/bin/env python3
"""Builds seowebandvideo.com product squeeze pages, the tools hub, free guides, pricing.json, llms.txt and sitemap.
Usage: python3 gen.py <repo_dir>   (Claude, 2026-12-19)"""
import sys, os, json, html, datetime, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from data import SITE, LEAD_ENDPOINT, PRODUCTS, GUIDES
OUT = sys.argv[1]
TODAY = "2026-12-19"
E = html.escape

HEAD = """<!DOCTYPE html>
<html lang="en" data-chakra="throat" data-strength="earthy">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{canon}">
<link rel="stylesheet" href="https://css.evolveearth.com/chakras.css">
<link rel="stylesheet" href="/assets/swv-pages.css">
<meta property="og:type" content="website"><meta property="og:site_name" content="SEO Web and Video"><meta property="og:title" content="{title}"><meta property="og:description" content="{desc}"><meta property="og:url" content="{canon}"><meta property="og:image" content="https://seowebandvideo.com/img/site-seowebandvideo.webp"><meta name="twitter:card" content="summary_large_image">
<link rel="alternate" type="application/json" href="/pricing.json" title="Products and prices">
<script type="application/ld+json">{ld}</script>
</head>
<body>
<header class="g-header">
  <div class="g-wrap g-header-in">
    <a class="g-brand" href="/">
      <svg class="g-mark" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="12" fill="none" stroke="var(--line)" stroke-width="1.5"/><circle cx="13" cy="13" r="7.5" fill="none" stroke="var(--link)" stroke-width="1.5"/><circle cx="13" cy="13" r="3" fill="var(--action)"/></svg>
      SEO Web &amp; Video
    </a>
    <div class="g-right">
      <div class="ee-menu" id="menu">
        <button type="button" class="ee-menu-btn" id="menu-btn" aria-expanded="false" aria-controls="menu-nav">Menu</button>
        <nav class="ee-menu-nav" id="menu-nav" aria-label="Main">
          <a href="/">Find my agent</a>
          <a href="/tools/"{cur_tools}>Tools</a>
          <a href="/guides/"{cur_guides}>Free guides</a>
          <a href="/#market">Marketplace</a>
        </nav>
      </div>
    </div>
  </div>
</header>
<main class="g-stage" id="stage">
"""
FOOT = """</main>
<footer class="g-footer">
  <div class="g-wrap g-footer-in">
    <span>SEO Web and Video · Part of Evolve Earth</span>
    <nav aria-label="Footer"><a href="/guides/">Free guides</a><a href="/pricing.json">Prices for AI agents</a><a href="/privacy/">Privacy</a><a href="mailto:info@seowebandvideo.com">info@seowebandvideo.com</a></nav>
  </div>
</footer>
<script src="/assets/swv-pages.js" defer></script>
</body>
</html>
"""

def page(path, title, desc, body, ld, section=""):
    canon = SITE + "/" + path + "/"
    h = HEAD.format(title=E(title), desc=E(desc), canon=E(canon), ld=json.dumps(ld, ensure_ascii=False).replace("</", "<\\/"),
                    cur_tools=' aria-current="true"' if section == "tools" else "",
                    cur_guides=' aria-current="true"' if section == "guides" else "")
    d = os.path.join(OUT, path)
    os.makedirs(d, exist_ok=True)
    prefix = "../" * (path.count("/") + 1)
    full = re.sub(r'(href|src)="/(?!/)', lambda m: m.group(1) + '="' + prefix, h + body + FOOT)
    full = full.replace('href="%s"' % prefix, 'href="%sindex.html"' % prefix) if False else full
    with open(os.path.join(d, "index.html"), "w") as f:
        f.write(full)

WHO = ('<label for="who-%s">Which fits you best?</label><select id="who-%s" name="who" class="g-select" required>'
       '<option value="">Pick one</option><option value="creates-video">I make videos</option><option value="needs-video">I need videos made</option>'
       '<option value="optimizes-video">I grow other people\'s videos</option><option value="does-seo">I do SEO for clients</option>'
       '<option value="needs-seo">I need more website visitors</option><option value="runs-ai-agents">I run AI agents</option><option value="other">Something else</option></select>')

def ladder(exclude):
    """What a new subscriber is offered next (the bait ladder)."""
    order = ["one-click-shortcuts", "prompt-ladder", "ai-drag-bridge", "ai-powertoys", "coworker-harness", "ai-agent-teams-course"]
    out = []
    for s in order:
        if s == exclude: continue
        p = next(x for x in PRODUCTS if x["slug"] == s)
        out.append('<a class="g-next" href="/tools/%s/"><b>%s</b><span>%s</span></a>' % (s, E(p["short"]), E(p["offer_title"])))
    return "".join(out[:3])

def offer_block(p):
    if p["status"] == "buy":
        act = '<button type="button" class="g-btn g-btn-lg" data-add="%s" data-name="%s" data-price="%d">%s · $%d</button>' % (p["slug"], E(p["name"]), p["price_usd"], E(p["cta"]), p["price_usd"])
        act += '<p class="g-fine">Checkout stays on this site. Card payments are processed by Stripe.</p>'
        act += '<form class="g-form g-quiet-form" data-lead="%s" data-kind="updates" novalidate><label for="em-%s">Not ready? Join free and get the One-Click Shortcuts app</label><div class="g-inline"><input id="em-%s" type="email" name="email" autocomplete="email" placeholder="you@example.com" required><input class="g-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="g-btn quiet" type="submit">Join free</button></div><p class="g-msg" role="status" aria-live="polite"></p></form>' % (p["slug"], p["slug"], p["slug"])
    else:
        extra = ""
        if p["status"] == "request":
            extra = '<label for="site-%s">Your website</label><input id="site-%s" type="url" name="site" placeholder="https://yourbusiness.com">' % (p["slug"], p["slug"])
        act = ('<form class="g-form" data-lead="%s" data-kind="%s" novalidate>' % (p["slug"], p["status"]) + extra +
               '<label for="em-%s">Your email</label><div class="g-inline"><input id="em-%s" type="email" name="email" autocomplete="email" placeholder="you@example.com" required>'
               '<input class="g-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="g-btn" type="submit">%s</button></div>'
               '<p class="g-msg" role="status" aria-live="polite"></p></form>' % (p["slug"], p["slug"], E(p["cta"])))
    return act

def check_page(p):
    body = f"""<div class="g-wrap g-squeeze">
  <section class="g-pitch">
    <p class="g-crumbs"><a href="/tools/">Tools</a> / {E(p['short'])}</p>
    <p class="g-kicker">Free check · 20 seconds</p>
    <h1 class="g-h1">Can AI find you?</h1>
    <p class="g-lead">Paste your website. We read it the way AI assistants and search crawlers do, score how ready it is to be recommended, and show you the first fixes.</p>
    <ul class="g-ticks"><li>Whether AI crawlers are allowed to read you</li><li>Whether your facts, text and answers are easy to quote</li><li>The three fixes that matter most, right now</li></ul>
  </section>
  <aside class="g-offer" aria-label="Free check" data-checker>
    <form class="g-form" data-check novalidate><label for="ck-url">Your website</label><div class="g-inline"><input id="ck-url" type="text" inputmode="url" autocomplete="url" placeholder="yourbusiness.com" required><button class="g-btn" type="submit">Check it</button></div><p class="g-msg" role="status" aria-live="polite"></p></form>
    <div class="g-result" hidden>
      <div class="g-score"><b data-score>0</b><span>/100</span></div>
      <p class="g-offer-n" data-verdict></p>
      <ol class="g-fixes" data-fixes></ol>
      <p class="g-locked" data-more></p>
      <form class="g-form" data-lead="ai-visibility-check" data-kind="request" novalidate><label for="em-ck">Send me the full report</label><div class="g-inline"><input id="em-ck" type="email" name="email" autocomplete="email" placeholder="you@example.com" required><input type="hidden" name="site"><input class="g-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="g-btn" type="submit">Send it</button></div><p class="g-msg" role="status" aria-live="polite"></p><p class="g-fine">We email you the report and our short monthly notes. Leave any time.</p></form>
    </div>
  </aside>
</div>
"""
    ld = {"@context": "https://schema.org", "@type": "WebApplication", "name": "Can AI find you? Free AI visibility check", "applicationCategory": "BusinessApplication",
          "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"}, "url": SITE + "/tools/ai-visibility-check/"}
    page("tools/%s" % p["slug"], "Can AI find you? Free AI visibility check · SEO Web and Video", "Free check: paste your website and see whether ChatGPT, Gemini and AI search can find, read and recommend you, with the first three fixes.", body, ld, "tools")

def pros_page():
    body = """<div class="g-wrap g-squeeze">
  <section class="g-pitch">
    <p class="g-kicker">For SEO, web and video pros</p>
    <h1 class="g-h1">Bring your services to people who are ready to buy.</h1>
    <p class="g-lead">List your services, products and partner offers next to our tools. Visitors arrive already knowing what they need, and checkout runs on our site, so you never chase a payment.</p>
    <ul class="g-ticks"><li>Your own back end to add services, products and affiliate offers</li><li>Every listing is reviewed before it goes live, so the marketplace stays trusted</li><li>Buyers pay through our secure on-site checkout; you deliver and get paid out</li></ul>
    <p class="g-inside">Pro accounts open in the order people join. Ready now? <a href="/#list">Start your first listing</a>.</p>
  </section>
  <aside class="g-offer" aria-label="Join as a pro">
    <p class="g-offer-k">Pro accounts</p>
    <p class="g-offer-t">Join the pro list</p>
    <p class="g-offer-n">Free to join. Tell us your work and we open your back end as seats open.</p>
    <form class="g-form" data-lead="pro-signup" data-kind="pro" novalidate><label for="site-pro">Your website or portfolio</label><input id="site-pro" type="url" name="site" placeholder="https://yourstudio.com"><label for="em-pro">Your email</label><div class="g-inline"><input id="em-pro" type="email" name="email" autocomplete="email" placeholder="you@yourstudio.com" required><input class="g-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="g-btn" type="submit">Join as a pro</button></div><p class="g-msg" role="status" aria-live="polite"></p></form>
  </aside>
</div>
"""
    ld = {"@context": "https://schema.org", "@type": "WebPage", "name": "For SEO, web and video pros", "url": SITE + "/pros/"}
    page("pros", "For SEO, web and video pros · SEO Web and Video", "List your SEO, web and video services, products and partner offers on SEO Web and Video. Every listing is reviewed; buyers pay through our on-site checkout.", body, ld, "")

def product_page(p):
    if p["slug"] == "ai-visibility-check": return check_page(p)
    gets = "".join("<li>%s</li>" % E(g) for g in p["gets"])
    body = f"""<div class="g-wrap g-squeeze">
  <section class="g-pitch">
    <p class="g-crumbs"><a href="/tools/">Tools</a> / {E(p['short'])}</p>
    <p class="g-kicker">{E(p['kicker'])}</p>
    <h1 class="g-h1">{E(p['h1'])}</h1>
    <p class="g-lead">{E(p['lead'])}</p>
    <ul class="g-ticks">{gets}</ul>
    <p class="g-inside"><b>What you get:</b> {E(p['inside'])}</p>
  </section>
  <aside class="g-offer" aria-label="Offer">
    <p class="g-offer-k">{E(p['name'])}</p>
    <p class="g-offer-t">{E(p['offer_title'])}</p>
    <p class="g-offer-n">{E(p['offer_note'])}</p>
    {offer_block(p)}
    <div class="g-after" hidden>
      <p class="g-offer-k">While you wait, people who joined also look at</p>
      <div class="g-nexts">{ladder(p['slug'])}</div>
    </div>
  </aside>
</div>
"""
    ld = {"@context": "https://schema.org", "@type": "Product", "name": p["name"], "description": p["lead"],
          "brand": {"@type": "Brand", "name": "SEO Web and Video"}, "url": SITE + "/tools/" + p["slug"] + "/"}
    if p["status"] == "buy":
        ld["offers"] = {"@type": "Offer", "price": str(p["price_usd"]), "priceCurrency": "USD", "url": SITE + "/tools/" + p["slug"] + "/", "availability": "https://schema.org/InStock"}
    elif p["status"] == "free":
        ld["offers"] = {"@type": "Offer", "price": "0", "priceCurrency": "USD", "availability": "https://schema.org/PreOrder"}
    page("tools/%s" % p["slug"], "%s · SEO Web and Video" % p["name"], p["lead"], body, ld, "tools")

def tools_hub():
    tiles = []
    for p in PRODUCTS:
        tag = {"buy": "$%d" % p.get("price_usd", 0), "free": "Free", "early": "Early access", "request": "Done for you", "private": "Private beta"}[p["status"]]
        tiles.append(f'<a class="g-tile" href="/tools/{p["slug"]}/"><span class="g-tag">{tag}</span><b>{E(p["name"])}</b><span class="g-tile-s">{E(p["h1"])}</span></a>')
    body = f"""<div class="g-wrap g-hub">
  <div class="g-hub-top">
    <div><p class="g-kicker">Tools</p><h1 class="g-h1">Tools for AI agents, and for the people who run them</h1>
    <p class="g-lead">Built for our own businesses first, used every day. Start with the free app, take only what helps.</p></div>
    <div class="g-hub-side"><a class="g-btn quiet" href="/open-source/seo-video-mcp/">Free open source helper</a><a class="g-btn quiet" href="/pricing.json">Prices for AI agents</a></div>
  </div>
  <div class="g-tiles">{''.join(tiles)}</div>
</div>
"""
    ld = {"@context": "https://schema.org", "@type": "ItemList", "name": "Tools from SEO Web and Video",
          "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": SITE + "/tools/" + p["slug"] + "/", "name": p["name"]} for i, p in enumerate(PRODUCTS)]}
    page("tools", "Tools for AI agents · SEO Web and Video", "Free and paid tools that give AI agents steady hands on Windows, plus prompts, a control room and a course for running agent teams.", body, ld, "tools")

def guide_page(g, i):
    steps = []
    n = len(g["steps"])
    for k, (h, t) in enumerate(g["steps"]):
        steps.append(f'<section class="g-step" data-step="{k}"{"" if k == 0 else " hidden"}><p class="g-step-n">Step {k+1} of {n}</p><h2 class="g-h2">{E(h)}</h2><p>{E(t)}</p></section>')
    dots = "".join(f'<button type="button" class="g-dot" data-to="{k}" aria-label="Step {k+1}"></button>' for k in range(n))
    nxt = GUIDES[(i + 1) % len(GUIDES)]
    body = f"""<div class="g-wrap g-guide">
  <section class="g-g-left">
    <p class="g-crumbs"><a href="/guides/">Free guides</a> / {E(g['short'])}</p>
    <h1 class="g-h1 g-h1-s">{E(g['title'])}</h1>
    <p class="g-lead">{E(g['desc'])}</p>
    <form class="g-form" data-lead="guide-{g['slug']}" data-kind="updates" novalidate><label for="em-g">Get guides picked for you by email</label><div class="g-inline"><input id="em-g" type="email" name="email" autocomplete="email" placeholder="you@example.com" required><input class="g-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="g-btn" type="submit">Join free</button></div><p class="g-msg" role="status" aria-live="polite"></p><p class="g-fine">Free gift when you join: the One-Click Shortcuts app.</p></form>
  </section>
  <article class="g-reader" data-reader>
    <div class="g-steps-wrap">{''.join(steps)}</div>
    <div class="g-reader-nav"><button type="button" class="g-btn quiet" data-move="-1">Back</button><div class="g-dots">{dots}</div><button type="button" class="g-btn" data-move="1">Next</button></div>
    <p class="g-fine">Next guide: <a href="/guides/{nxt['slug']}/">{E(nxt['short'])}</a></p>
  </article>
</div>
"""
    ld = {"@context": "https://schema.org", "@type": "HowTo", "name": g["title"], "description": g["desc"],
          "step": [{"@type": "HowToStep", "position": k + 1, "name": h, "text": t} for k, (h, t) in enumerate(g["steps"])],
          "publisher": {"@type": "Organization", "name": "SEO Web and Video", "url": SITE}, "datePublished": TODAY}
    page("guides/%s" % g["slug"], g["title"] + " · SEO Web and Video", g["desc"], body, ld, "guides")

def guides_hub():
    tiles = "".join(f'<a class="g-tile" href="/guides/{g["slug"]}/"><span class="g-tag">{len(g["steps"])} steps</span><b>{E(g["title"])}</b><span class="g-tile-s">{E(g["desc"])}</span></a>' for g in GUIDES)
    body = f"""<div class="g-wrap g-hub">
  <div class="g-hub-top">
    <div><p class="g-kicker">Free guides</p><h1 class="g-h1">Get found on search, video and AI assistants</h1>
    <p class="g-lead">Short, honest guides. No tool pushing: we say what works and what the data says does not.</p></div>
    <div class="g-hub-side"><a class="g-btn" href="/tools/one-click-shortcuts/">Free app when you join</a></div>
  </div>
  <div class="g-tiles g-tiles-3">{tiles}</div>
</div>
"""
    ld = {"@context": "https://schema.org", "@type": "ItemList", "name": "Free guides from SEO Web and Video",
          "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": SITE + "/guides/" + g["slug"] + "/", "name": g["title"]} for i, g in enumerate(GUIDES)]}
    page("guides", "Free guides to search, video and AI visibility · SEO Web and Video", "Free step-by-step guides: get named by AI assistants, YouTube chapters, long video to shorts, video SEO, llms.txt and selling to AI agents.", body, ld, "guides")

def machine_files():
    prods = []
    for p in PRODUCTS:
        e = {"id": p["slug"], "name": p["name"], "summary": p["lead"], "page": SITE + "/tools/" + p["slug"] + "/",
             "status": {"buy": "buy_now", "free": "free_with_signup", "early": "early_access", "request": "request_quote", "private": "private_waitlist"}[p["status"]]}
        if p["status"] == "buy":
            e.update({"price": {"amount": p["price_usd"], "currency": "USD", "billing": "one_time"},
                      "checkout": {"type": "on_site_cart", "page": SITE + "/tools/" + p["slug"] + "/", "agent_order": {"method": "POST", "url": LEAD_ENDPOINT, "body": {"site": "seowebandvideo", "email": "<buyer email>", "intent": "order:" + p["slug"]}}},
                      "delivery": "instant download after payment"})
        else:
            e["signup"] = {"method": "POST", "url": LEAD_ENDPOINT, "content_type": "application/json",
                           "body": {"site": "seowebandvideo", "email": "<buyer email>", "intent": p["slug"], "message": "<optional note>"}}
        prods.append(e)
    doc = {"seller": {"name": "SEO Web and Video", "url": SITE, "contact": "info@seowebandvideo.com", "parent": "Evolve Earth"},
           "updated": TODAY, "currency": "USD", "products": prods,
           "free_for_agents": {"name": "SEO and video helper (MCP server)", "url": SITE + "/open-source/seo-video-mcp/", "license": "MIT"},
           "guides": [SITE + "/guides/" + g["slug"] + "/" for g in GUIDES]}
    with open(os.path.join(OUT, "pricing.json"), "w") as f:
        json.dump(doc, f, indent=2, ensure_ascii=False)
    lines = ["# SEO Web and Video", "", "> AI agents and tools for website search traffic, video views, short clips and being found by AI assistants. Part of Evolve Earth.", "",
             "## Products and prices", "- [Machine-readable products and prices](%s/pricing.json)" % SITE, "- [All tools](%s/tools/)" % SITE]
    lines += ["- [%s](%s/tools/%s/): %s" % (p["name"], SITE, p["slug"], p["lead"]) for p in PRODUCTS]
    lines += ["", "## Free for AI agents", "- [SEO and video helper, open source MCP server](%s/open-source/seo-video-mcp/)" % SITE, "", "## Free guides"]
    lines += ["- [%s](%s/guides/%s/)" % (g["title"], SITE, g["slug"]) for g in GUIDES]
    lines += ["", "## Contact", "- info@seowebandvideo.com", ""]
    with open(os.path.join(OUT, "llms.txt"), "w") as f:
        f.write("\n".join(lines))
    urls = ["", "pros/", "tools/", "guides/", "open-source/seo-video-mcp/", "newsletter", "privacy/"] + ["tools/%s/" % p["slug"] for p in PRODUCTS] + ["guides/%s/" % g["slug"] for g in GUIDES]
    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    sm += ["  <url><loc>%s/%s</loc><lastmod>%s</lastmod></url>" % (SITE, u, TODAY) for u in urls]
    sm.append("</urlset>")
    with open(os.path.join(OUT, "sitemap.xml"), "w") as f:
        f.write("\n".join(sm) + "\n")
    with open(os.path.join(OUT, "robots.txt"), "w") as f:
        f.write("User-agent: *\nAllow: /\nDisallow: /_archive/\nDisallow: /versions/\n\nSitemap: %s/sitemap.xml\n" % SITE)

def open_source_page():
    body = """<div class="g-wrap g-squeeze">
  <section class="g-pitch">
    <p class="g-crumbs"><a href="/tools/">Tools</a> / Open source</p>
    <p class="g-kicker">Free · Open source · MIT licence</p>
    <h1 class="g-h1">A free SEO and video helper for your AI assistant</h1>
    <p class="g-lead">Plug it into Claude, Cursor or any app that supports MCP. Ask it to check a page, write YouTube chapters or suggest titles. One Python file, nothing to install.</p>
    <ul class="g-ticks"><li>Checks a page for title, description, headings, structured data, alt text, sitemap and llms.txt</li><li>Turns a timed transcript into YouTube chapters that follow YouTube's rules</li><li>Suggests ten titles written the way people search</li></ul>
  </section>
  <aside class="g-offer" aria-label="Download">
    <p class="g-offer-k">seo-video-helper 1.0</p>
    <p class="g-offer-t">Free download</p>
    <a class="g-btn g-btn-lg" href="/open-source/seo-video-mcp/server.py" download>Download server.py</a>
    <p class="g-code">{"mcpServers": {"seo-video-helper":
  {"command": "python3", "args": ["/path/to/server.py"]}}}</p>
    <p class="g-fine"><a href="/open-source/seo-video-mcp/README.md">Read me</a> · <a href="/open-source/seo-video-mcp/LICENSE">MIT licence</a> · <a href="https://github.com/evolveearth/seowebandvideo-site/tree/main/open-source/seo-video-mcp">Source on GitHub</a></p>
  </aside>
</div>
"""
    ld = {"@context": "https://schema.org", "@type": "SoftwareApplication", "name": "SEO and video helper (MCP server)", "applicationCategory": "DeveloperApplication",
          "operatingSystem": "Windows, macOS, Linux", "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"}, "license": "https://opensource.org/licenses/MIT"}
    page("open-source/seo-video-mcp", "Free SEO and video MCP server · SEO Web and Video", "A free, open source MCP server that checks pages for SEO problems, writes YouTube chapters and suggests titles.", body, ld, "tools")

def thanks_page():
    body = """<div class="g-wrap g-squeeze"><section class="g-pitch"><p class="g-kicker">Order</p><h1 class="g-h1">Thank you.</h1><p class="g-lead">We are confirming your payment with Stripe. Your download appears here in a moment.</p></section>
  <aside class="g-offer" aria-label="Your order" data-thanks><p class="g-offer-n">Checking your payment…</p></aside></div>
"""
    page("tools/thanks", "Thank you · SEO Web and Video", "Your order.", body, {"@context": "https://schema.org", "@type": "WebPage", "name": "Order confirmation"}, "tools")
    pth = os.path.join(OUT, "tools/thanks/index.html"); t = open(pth).read().replace("<head>", '<head>\n<meta name="robots" content="noindex">', 1); open(pth, "w").write(t)

open_source_page()
pros_page()
thanks_page()
for p in PRODUCTS: product_page(p)
tools_hub()
for i, g in enumerate(GUIDES): guide_page(g, i)
guides_hub()
machine_files()
print("built", len(PRODUCTS), "product pages,", len(GUIDES), "guides")
