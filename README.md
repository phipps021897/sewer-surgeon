# Sewer Surgeon website

Static, SEO-first rebuild of sewersurgeon.co.uk. No dependencies: Node 18+ only.

    node build.mjs        # writes the site to dist/

## Where things live

- `src/site.mjs`      phone, review counts, social links, logo, gallery media, testimonials
- `src/services.mjs`  one entry per service page
- `src/areas.mjs`     one entry per town page
- `src/faqs.mjs`      FAQ page content
- `src/styles.css`    all styling (inlined into every page at build)
- `src/guides.mjs`, `src/combos.mjs`, `src/jobs.mjs`  advice guides, town + service pages, recent work
- `src/posts.mjs`     blog posts (`/blog/`); add new ones at the top with a `published` date
- `public/`           copied as-is: favicon, logo, videos, `CNAME` (custom domain), `.nojekyll`
- `.github/workflows/deploy.yml`  builds and publishes to GitHub Pages on every push to `main`

## Going live (GitHub Pages)

1. Push this folder to a GitHub repository (branch `main`). On a free GitHub plan the repository must be public.
2. In the repository: Settings > Pages > Source: **GitHub Actions**. The workflow then builds and publishes on every push.
3. Settings > Pages > Custom domain: `sewersurgeon.co.uk`, then tick Enforce HTTPS once the certificate is issued.
4. At the domain registrar, point DNS at GitHub Pages (four A records for the apex, and a CNAME for `www` to `<user>.github.io`). Keep the domain registered where it is.
5. In Google Search Console, verify the domain and submit `https://sewersurgeon.co.uk/sitemap.xml`.
6. Set the website link on the Google Business Profile to the new home page.

## Quote form

GitHub Pages cannot receive form posts. Set `form.endpoint` in `src/site.mjs` to the address from a form
service (Formspree, Web3Forms or similar; Web3Forms also needs `form.accessKey`). While it is empty, the
contact page shows a call-back panel instead of the form.

## Old addresses

The old GoDaddy addresses (`/our-services`, `/contact-us`, `/who-we-work-with`, `/photo-gallery`,
`/video-gallery`) are generated as small forwarding pages by `build.mjs` (see `oldUrls`).
