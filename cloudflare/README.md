# Deepak Singh portfolio on Cloudflare

The public directory contains the V60 design prepared as static HTML, CSS, JavaScript and media. The existing application at the repository root is retained. This directory is the production source for the Cloudflare site.

## Cloudflare Workers Builds

In Workers & Pages, open the portfolio Worker and select Settings → Build. Connect the GitHub repository if necessary.

| Setting | Value |
| --- | --- |
| Repository | DRP347/deepak-singh-portfolio |
| Production branch | `cloudflare/portfolio-v60` |
| Root directory | `cloudflare` |
| Build command | Leave empty |
| Deploy command | `npx wrangler deploy --assets ./public --name YOUR_WORKER_NAME` |

Replace YOUR_WORKER_NAME with the exact Worker name from the dashboard. Start a production build from the latest commit on this branch. The repository root contains the older Vite app. A log showing vite build means the wrong project is being built.

Verify the workers.dev homepage, /work/, /journal/, /about, /contact and /sitemap.xml. About should link to Rep. Future pushes to the configured production branch deploy automatically when the build trigger is enabled.

## Domain connection

1. Add deepakkssingh.com to the same Cloudflare account. Compare the imported DNS records with GoDaddy. Preserve mail and verification records, including _dmarc.
2. If DNSSEC is enabled, follow [Cloudflare's migration instructions](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/) before changing nameservers.
3. In GoDaddy's domain Nameservers settings enter the exact pair assigned by Cloudflare. Wait for Active status.
4. In the portfolio Worker, use Settings → Domains & Routes → Add → Custom Domain for deepakkssingh.com and www.deepakkssingh.com. Resolve any conflicting imported parking records for these hosts in Cloudflare. Leave mail records alone.
5. After certificate activation, enable Always Use HTTPS. In Cloudflare Rules, add a Single Redirect from `https://www.deepakkssingh.com/*` to `https://deepakkssingh.com/${1}` with status 301 and Preserve query string enabled. Workers static _redirects does not support domain-level redirects.
6. Verify both hosts, HTTPS, a nested URL with a query string, 404 and sitemap.xml. Re-enable DNSSEC using the new Cloudflare DS if applicable.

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
