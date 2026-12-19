# Global blog Worker (Cloudflare sites)

DOES: puts the global blog live at /blog/ on evolveearth.com, tantricunity.com, poweryogadiet.com, oshna.com, hibalove.com,
seowebandvideo.com, bestofmusthave.com and onetruedao.com, without touching the chakra-sites Worker that serves
every other page. Closing Claims and PrepRestore blogs ship from the Hostinger repo instead.

- Source of truth: the global PHP blog engine (markdown posts, QA gate, feeds). `dist/` here is its static export.
- Deploy: `.github/workflows/deploy-global-blog.yml`, gated on the org secrets CLOUDFLARE_API_TOKEN and
  CLOUDFLARE_ACCOUNT_ID. Routes are made only for zones that exist in the account.
- Footer pop-up: each site page needs one line before </body>:
  `<script src="/blog/assets/footer-blog-menu.js" data-base="/blog" defer></script>`
