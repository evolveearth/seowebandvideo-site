// DOES: Free "Can AI find you?" check. POST {url} -> score out of 100, the 3 most important fixes, and how many more were found.
//       Runs as a Cloudflare Pages Function at seowebandvideo.com/api/ai-check (deployed with the site from GitHub).
// SAFETY: public web pages only (no private, local or numeric addresses), one page plus robots.txt and llms.txt,
//         8 s timeout, 1.5 MB cap, about 10 checks per visitor address per hour per server.
// Built 2026-12-19 by Claude (5-communications thread "Polish every product squeeze page").
const HITS = new Map();
const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended', 'CCBot'];
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

function safeUrl(raw) {
  let u; try { u = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
  const h = u.hostname.toLowerCase();
  if (!h.includes('.') || /^[\d.]+$/.test(h) || h.includes(':') || /(^|\.)(localhost|local|internal|lan|home|corp|intranet|test|invalid|example)$/.test(h)) return null;
  if (u.port && !['80', '443'].includes(u.port)) return null;
  return u;
}
async function get(url, limit) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), 8000);
  try {
    const r = await fetch(url, { signal: c.signal, redirect: 'follow', headers: { 'user-agent': 'SEOWebAndVideo-AICheck/1.0 (+https://seowebandvideo.com/tools/ai-visibility-check/)' } });
    const buf = await r.arrayBuffer();
    return { status: r.status, text: new TextDecoder().decode(buf.slice(0, limit)), finalUrl: r.url };
  } catch (e) { return { status: 0, text: '', error: String(e) }; } finally { clearTimeout(t); }
}
const pick = (re, s) => { const m = s.match(re); return m ? m[1].replace(/\s+/g, ' ').trim() : ''; };

export async function onRequestPost({ request }) {
  const ip = request.headers.get('cf-connecting-ip') || 'x'; const now = Date.now();
  const list = (HITS.get(ip) || []).filter(t => now - t < 3600e3);
  if (list.length >= 10) return json({ ok: false, error: 'You have run several checks in a short time. Please try again in an hour.' }, 429);
  list.push(now); HITS.set(ip, list);
  let body = {}; try { body = await request.json(); } catch {}
  const u = safeUrl(String(body.url || '').trim());
  if (!u) return json({ ok: false, error: 'Please enter a public website address, like yourbusiness.com.' }, 400);

  const page = await get(u.toString(), 1_500_000);
  if (!page.status) return json({ ok: false, error: 'We could not reach that site. Check the address and try again.' }, 200);
  const html = page.text, base = u.origin;
  const [robots, llms] = await Promise.all([get(base + '/robots.txt', 200_000), get(base + '/llms.txt', 200_000)]);

  const checks = [];
  const add = (id, weight, pass, fix, why) => checks.push({ id, weight, pass, fix, why });
  const title = pick(/<title[^>]*>([\s\S]*?)<\/title>/i, html);
  const desc = pick(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i, html) || pick(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i, html);
  const h1s = (html.match(/<h1[\s>]/gi) || []).length;
  const ld = (html.match(/application\/ld\+json/gi) || []).length;
  const orgLd = /"@type"\s*:\s*"(Organization|LocalBusiness|Corporation|ProfessionalService|Store|Restaurant|MedicalBusiness)"/i.test(html);
  const faq = /"@type"\s*:\s*"(FAQPage|HowTo|Product|Service|VideoObject)"/i.test(html);
  const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const words = text.split(' ').filter(Boolean).length;
  const blocked = []; const rb = robots.status === 200 ? robots.text : '';
  if (rb) {
    const groups = rb.split(/\n(?=\s*user-agent)/i);
    for (const bot of AI_BOTS) for (const g of groups) if (new RegExp('user-agent:\\s*' + bot, 'i').test(g) && /disallow:\s*\/\s*$/im.test(g)) blocked.push(bot);
    const star = groups.find(g => /user-agent:\s*\*/i.test(g));
    if (star && /disallow:\s*\/\s*$/im.test(star)) blocked.push('all crawlers');
  }
  const contact = /(tel:|mailto:|\b\d{3}[-.\s)]\s?\d{3}[-.\s]\d{4}\b)/i.test(html);
  const about = /href=["'][^"']*(about|team|our-story)/i.test(html);
  const ogImg = /property=["']og:image["']/i.test(html);
  const canonical = /rel=["']canonical["']/i.test(html);
  const jsShell = words < 120 && /<script/i.test(html);

  add('ai_crawlers', 18, blocked.length === 0, blocked.length ? 'Your robots.txt blocks ' + [...new Set(blocked)].join(', ') + '. AI assistants cannot read or recommend pages they are blocked from.' : '', 'AI assistants can only recommend what they can read.');
  add('readable_text', 15, !jsShell && words >= 250, jsShell ? 'Your home page shows almost no text until scripts run. Many AI crawlers do not run scripts, so they see a nearly empty page.' : 'Your home page has only about ' + words + ' words. Say plainly what you do, for whom and where, in the first lines.', 'AI answers quote clear text.');
  add('business_facts', 14, orgLd, 'Add Organization or LocalBusiness structured data with your name, what you do, area served and contact, so machines read the facts without guessing.', 'Assistants name businesses whose facts they can confirm.');
  add('title', 8, !!title && title.length <= 65, title ? 'Your page title is ' + title.length + ' characters. Keep it near 60, with what you do and where.' : 'Your page has no title. It is the first line search and AI tools read.', 'Titles tell machines what the page is about.');
  add('description', 7, !!desc && desc.length <= 165, desc ? 'Your description runs long. Keep it near 155 characters and answer why someone should choose you.' : 'Add a meta description that says who you help and how, in one or two sentences.', 'Descriptions are often reused as the summary.');
  add('one_h1', 6, h1s === 1, h1s ? 'You have ' + h1s + ' main headings. Use one H1 that states what the page is about.' : 'Add one main heading (H1) that says what you do.', 'One clear heading helps machines summarize the page.');
  add('answer_blocks', 10, faq, 'Add short question-and-answer sections (with FAQ, Service or Product structured data) for the questions customers ask AI about your field.', 'AI assistants quote direct answers to direct questions.');
  add('trust', 8, contact && about, 'Make your contact details and an About page easy to find from the home page. Assistants prefer businesses they can verify.', 'Real contact details build trust with people and machines.');
  add('llms_txt', 4, llms.status === 200 && llms.text.length > 20, 'Add a short llms.txt file that links your key pages. It is cheap to keep, though few AI tools read it yet.', 'A plain map for AI tools.');
  add('canonical', 5, canonical, 'Add a canonical link so search and AI tools know the main address of this page.', 'Avoids split signals between duplicate addresses.');
  add('share_image', 5, ogImg, 'Add a share image (og:image) so your links look right when AI tools and social apps show them.', 'Links with images get chosen more often.');

  const total = checks.reduce((s, c) => s + c.weight, 0);
  const score = Math.round(100 * checks.filter(c => c.pass).reduce((s, c) => s + c.weight, 0) / total);
  const fails = checks.filter(c => !c.pass).sort((a, b) => b.weight - a.weight);
  const verdict = score >= 80 ? 'AI can read you well. Now the work is getting named for the right questions.' : score >= 55 ? 'AI can find you, but it has reasons to name someone else first.' : 'AI will struggle to find you, read you or trust you right now.';
  return json({ ok: true, url: page.finalUrl || u.toString(), score, verdict,
    sample: fails.slice(0, 3).map(c => ({ fix: c.fix, why: c.why })),
    more: Math.max(0, fails.length - 3), checked: checks.length,
    note: 'This free check reads one page. The full report also checks the questions your customers ask AI and who gets named today.' });
}
export const onRequestGet = () => json({ ok: false, error: 'Send a POST with {"url": "yourbusiness.com"}.' }, 405);
