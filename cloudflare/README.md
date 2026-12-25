# Deepak Singh portfolio on Cloudflare

The public directory contains the V60 design prepared as static HTML, CSS, JavaScript and media. The existing application at the repository root is retained. This directory is the production source for the Cloudflare site.

## Cloudflare Pages configuration

Import DRP347/deepak-singh-portfolio through Workers & Pages → Create application → Continue to Pages → Import an existing Git repository.

| Setting | Value |
| --- | --- |
| Project name | deepak-portfolio, or another available name |
| Production branch | cloudflare/portfolio-v60 |
| Root directory | cloudflare |
| Framework preset | None |
| Build command | Leave empty |
| Build output directory | public |
| Environment variables | None required |

Push future changes to this production branch to deploy them. For larger changes, open a branch and use its Cloudflare preview before merging into the production branch. Do not select the old root Vite application as the Cloudflare build output.

## Domain connection

1. Add deepakkssingh.com as a website/zone in the same Cloudflare account. Use the Free plan if it meets the account's requirements.
2. Review imported DNS against the current GoDaddy records. Preserve mail-related MX and TXT records. Do not copy the old GoDaddy NS/SOA as manually managed Cloudflare records.
3. In GoDaddy, open the domain's Nameservers settings. Choose custom nameservers and enter the two exact names assigned by Cloudflare. Do not edit the locked NS rows shown in GoDaddy's DNS table. The registrar remains GoDaddy.
4. Wait for the Cloudflare zone to become Active.
5. In the Pages project's Custom domains, add deepakkssingh.com and www.deepakkssingh.com. Use this workflow before manually creating CNAMEs. Resolve conflicts with the imported parked apex A record and old www CNAME when Cloudflare prompts.
6. Let Cloudflare provision the certificate and show both domains as Active. The repository redirects www to the apex. Verify the redirect preserves paths and query strings.
7. In Cloudflare, enable Always Use HTTPS after certificate activation. If DNSSEC is enabled at GoDaddy, follow Cloudflare's migration procedure to remove the old DS before switching nameservers, then enable DNSSEC with the new Cloudflare DS after activation.
8. Verify the apex, www redirect, HTTPS, deep project links, missing-page 404, robots.txt and sitemap.xml.

No origin server or VPS is needed. Do not add an arbitrary A-record IP. For Pages at the apex, Cloudflare manages the flattened CNAME after custom-domain setup.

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
