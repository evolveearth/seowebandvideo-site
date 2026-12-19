/* DOES: Serves the global blog (zoom index, posts, RSS, Atom, JSON Feed, sitemap) at <site>/blog/ for the
         Cloudflare-hosted sites. Only requests under /blog reach this Worker (its routes are <domain>/blog*), so
         every other page keeps coming from the site's own Worker.
   IN:   request host + path; static files in dist/<domain>/blog/ built by the global PHP blog engine.
   OUT:  the matching file, or a 404 that points back to the blog index. MIT. */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const host = url.hostname.replace(/^www\./, '');
    if (url.pathname === '/blog') return Response.redirect(url.origin + '/blog/' + url.search, 301);
    if (!url.pathname.startsWith('/blog/')) return fetch(request);
    const asset = new URL('/' + host + url.pathname, url.origin);
    const res = await env.ASSETS.fetch(new Request(asset, request));
    if (res.status === 404) {
      const idx = await env.ASSETS.fetch(new Request(new URL('/' + host + '/blog/index.html', url.origin), request));
      return new Response(idx.body, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
    }
    const out = new Response(res.body, res);
    if (/\.(xml)$/.test(url.pathname)) out.headers.set('content-type', 'application/xml; charset=utf-8');
    if (/feed\.json$/.test(url.pathname)) out.headers.set('content-type', 'application/feed+json; charset=utf-8');
    out.headers.set('x-served-by', 'global-blog');
    return out;
  }
};
