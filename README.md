# Deepak Singh portfolio · Cloudflare Pages

This branch serves the V60 static portfolio for deepakkssingh.com. Use this branch for future edits. The older Vite application stays on main.

## Git deployment

In Workers & Pages select Create application, then choose Continue to Pages at the bottom and import DRP347/deepak-singh-portfolio through GitHub. Create a separate Pages project, for example deepakkssingh-portfolio.

| Field | Value |
| --- | --- |
| Production branch | pages-production |
| Framework | None |
| Root directory | Repository root (leave empty) |
| Build command | Leave empty |
| Build output directory | public |

If you see a Wrangler deploy command, return to the Pages creation screen. Verify the pages.dev production URL, including /work/, /journal/, /about and /contact. About links to Rep. Once the Pages deployment works, disconnect the older deepak-singh-portfolio Worker's Git build trigger if no longer needed.

## Custom domain

Add deepakkssingh.com as a zone in the same Cloudflare account. Review imported records, including mail and verification records. If applicable, follow Cloudflare's DNSSEC migration steps before switching to the two assigned nameservers at GoDaddy. When the zone is active, add the apex and www hosts through the Pages project's Custom domains settings. Resolve conflicting parking records for those hosts. If a host is already bound to the previous Worker, remove that binding when ready to move the host.

After certificate activation use a Cloudflare Single Redirect rule from https://www.deepakkssingh.com/* to https://deepakkssingh.com/${1} with status 301 and query preservation enabled. Enable Always Use HTTPS. Check the sitemap, robots.txt and missing-page response on the final domain.

## Editing

- public/index.html, public/work/index.html, public/journal/index.html, public/about.html and public/contact.html contain the main pages.
- public/assets/portfolio.css and portfolio.js contain the shared presentation and interactions.
- public/work/*.html are indexable standalone case studies. The case reader also consumes public/assets/cases.json. Keep both representations consistent when editing project content.
- public/journal/*.html are indexable standalone articles. The Journal reader's source articles live inside the Journal index HTML. Update both representations when changing editorial content.
- public/assets/cases.css and reader.js support standalone case studies.
- public/media contains media and self-hosted fonts. Hashed media receives a one-year immutable cache policy. When changing a hashed asset, use a new filename and update references.
- public/tools contains the existing Pixel Forge and game demos. Rep remains an external live link in About.

## SEO and performance

Each public editorial document contains its own readable HTML, title, description, canonical, social metadata and JSON-LD. The sitemap lists the primary pages and the project/article permalinks. Reader overlays preserve the visual experience while their links expose standalone pages.

The homepage uses shared external CSS/JS and separately cached font/media files. Case-reader data is fetched only when opening a case study. Demo HTML is loaded only when launched. No third-party analytics has been added.

Deployment acceptance checks

- Check mobile and desktop navigation, horizontal drag, vertical page turns, reader open/close, browser back and reduced motion.
- Check all project and article URLs directly, with JavaScript disabled as well as enabled.
- Verify final HTML, headers and redirects on Cloudflare. Run PageSpeed Insights on the live homepage, Work and a representative project. Lab scores depend on the deployed response and test conditions.
- Aim for field LCP ≤2.5 seconds, INP ≤200 ms and CLS ≤0.1 at the 75th percentile. A newly launched domain may have insufficient field data initially.
- Verify the domain in Google Search Console using its provided TXT record, then submit https://deepakkssingh.com/sitemap.xml. Inspect the homepage and main project URLs after launch.
- Review indexing, page titles, enquiries and real visitor performance after launch. Search rankings and conversion outcomes require observation and ongoing improvements.
- Keep case studies specific about the problem, your role, the design decisions and demonstrable results. Add client outcomes only when confirmed. Do not invent ratings, reviews or project statistics.

The source is ready for deployment testing. No live Lighthouse score, search ranking, indexing result or conversion rate has been claimed.
