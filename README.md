# Deepak Singh portfolio

Cloudflare Pages publishes `public/` from the `pages-production` branch to https://deepakkssingh.com/. The separate Vite application on `main` is unrelated to this deployment. The Pages project is `deepakkssingh-v60`, with no framework preset or build command. Keep the root directory blank. The Cloudflare www rule redirects to the HTTPS root domain and preserves the path and query.

## Editing the portfolio

- The five primary routes have standalone HTML. Each uses `assets/portfolio.css` and `assets/portfolio.js`. Work and Journal also load `archive.css` and their own scripts.
- Edit a project in `public/work/<slug>.html`. The Work viewer embeds that same page. Its layout and interactions use `cases.css` and `reader.js`. Keep the initial capture, gallery, reader packet and preview image consistent.
- Journal articles have standalone pages and a visual reader. When editing notes, keep the index templates, the process copy in `journal.js` and the article in sync.
- The MP4 and screenshots use immutable hashed paths. Give changed media a new filename. Keep the original full-size capture for the image viewer.
- To retain Google verification, keep the homepage verification meta tag. The verified URL-prefix property is https://deepakkssingh.com/. Google accepted the sitemap with 18 URLs at launch.

## Release checks

Run `python3 check_site.py` from this branch. Check the homepage in a new session and with reduced motion. Verify the archive and index views, project switching, enlarged images, journal notes, booking and Rep. Include a short landscape phone, a 4:3 viewport, ultrawide and 4K. On a headset, check focus visibility and activation in the standard 2D browser window. The site does not require immersive mode.

After a release check the Pages deployment, the public sitemap, missing-page status and the www redirect with a query string. Run mobile and desktop Lighthouse on the public homepage and mobile tests on Work and a representative project. Compare repeated tests under the same conditions. Check Search Console for indexing and real-user Core Web Vitals once sufficient traffic exists.
