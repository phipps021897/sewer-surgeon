// Zero-dependency static site generator. Run: node build.mjs  ->  writes ./dist
import { mkdirSync, writeFileSync, rmSync, cpSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { site } from './src/site.mjs';
import { services } from './src/services.mjs';
import { areas } from './src/areas.mjs';
import { faqs } from './src/faqs.mjs';
import { guides } from './src/guides.mjs';
import { posts } from './src/posts.mjs';
import { combos } from './src/combos.mjs';
import { jobs } from './src/jobs.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, 'dist');
const today = new Date().toISOString().slice(0, 10);
const year = new Date().getFullYear();
const pages = []; // { path, priority } for the sitemap

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const abs = (p) => site.url + p;
const tel = `tel:${site.phoneE164}`;
const svc = (slug) => services.find((s) => s.slug === slug);
const area = (slug) => areas.find((a) => a.slug === slug);
const fmtDate = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const css = readFileSync(join(root, 'src/styles.css'), 'utf8');

const icons = {
  phone: '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>',
  check: '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  star: '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1z"/></svg>',
  drop: '<svg aria-hidden="true" viewBox="0 0 24 24" width="26" height="26"><path fill="currentColor" d="M12 2.5S5 10 5 15a7 7 0 0 0 14 0c0-5-7-12.500-7-12.500z"/></svg>',
};

/* ---------- structured data ---------- */
const businessId = abs('/#business');
const businessLd = () => ({
  '@type': 'Plumber',
  '@id': businessId,
  name: site.name,
  legalName: site.legalName,
  url: abs('/'),
  telephone: site.phoneE164,
  ...(site.email ? { email: site.email } : {}),
  ...(site.logo ? { logo: abs(site.logo), image: abs(site.logo) } : {}),
  description: `24-hour drainage and plumbing contractor based in ${site.baseTown}, covering ${site.county}. Blocked drains, CCTV drain surveys, drain repairs and lining, and emergency plumbing.`,
  slogan: site.strapline,
  priceRange: '££',
  address: { '@type': 'PostalAddress', addressLocality: site.baseTown, addressRegion: site.county, addressCountry: 'GB' },
  geo: { '@type': 'GeoCoordinates', latitude: site.geo.lat, longitude: site.geo.lng },
  openingHoursSpecification: [{
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    opens: '00:00', closes: '23:59',
  }],
  areaServed: [
    { '@type': 'AdministrativeArea', name: site.county },
    ...areas.map((a) => ({ '@type': 'City', name: a.name })),
  ],
  hasOfferCatalog: {
    '@type': 'OfferCatalog', name: 'Drainage and plumbing services',
    itemListElement: services.map((s) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: s.name, url: abs(`/services/${s.slug}/`) } })),
  },
  sameAs: [site.google.url, site.facebook, site.instagram].filter(Boolean),
});
const crumbsLd = (crumbs) => ({
  '@type': 'BreadcrumbList',
  itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: abs(c.path) })),
});
const faqLd = (items) => ({
  '@type': 'FAQPage',
  mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});

/* ---------- shared fragments ---------- */
const logoHtml = site.logo
  ? `<img src="${site.logo}" alt="${esc(site.legalName)}" width="165" height="64">`
  : `<span class="wordmark"><span class="mark">${icons.drop}</span><span><strong>Sewer Surgeon</strong><small>Drainage &amp; Plumbing</small></span></span>`;

const nav = [
  ['/services/', 'Services'], ['/areas/', 'Areas'], ['/reviews/', 'Reviews'], ...(site.videos.length || site.photos.length ? [['/gallery/', 'Gallery']] : []), ['/about/', 'About'], ['/blog/', 'Blog'], ['/faqs/', 'FAQs'], ['/contact/', 'Contact'],
];

const header = (path) => `
<a class="skip" href="#main">Skip to content</a>
<div class="topbar"><div class="wrap"><span>24/7 emergency call-outs across ${site.county}</span><a href="${site.google.url}" rel="noopener">${icons.star} ${site.google.rating} on Google</a></div></div>
<header class="site-header"><div class="wrap">
  <a class="brand" href="/" aria-label="${esc(site.name)} home">${logoHtml}</a>
  <nav aria-label="Main"><ul>${nav.map(([h, l]) => `<li><a href="${h}"${path.startsWith(h) ? ' aria-current="page"' : ''}>${l}</a></li>`).join('')}</ul></nav>
  <a class="btn btn-call" href="${tel}">${icons.phone}<span>${site.phoneDisplay}</span></a>
</div></header>`;

const footer = () => `
<footer class="site-footer"><div class="wrap">
  <div class="foot-grid">
    <div>
      <p class="foot-brand">${esc(site.legalName)}</p>
      <p>${esc(site.strapline)}.</p>
      <p>24-hour drainage and plumbing contractor based in ${site.baseTown}, covering the whole of ${site.county}.</p>
      <p><a class="foot-phone" href="${tel}">${site.phoneDisplay}</a></p>
    </div>
    <div><h2>Services</h2><ul>${services.map((s) => `<li><a href="/services/${s.slug}/">${esc(s.name)}</a></li>`).join('')}</ul></div>
    <div><h2>Areas we cover</h2><ul>${areas.map((a) => `<li><a href="/areas/${a.slug}/">${esc(a.name)}</a></li>`).join('')}</ul></div>
    <div><h2>Company</h2><ul>
      <li><a href="/about/">About us</a></li><li><a href="/reviews/">Reviews</a></li>${site.videos.length || site.photos.length ? '<li><a href="/gallery/">Gallery</a></li>' : ''}<li><a href="/guides/">Drain advice</a></li><li><a href="/blog/">Blog</a></li>${jobs.length ? '<li><a href="/recent-work/">Recent work</a></li>' : ''}<li><a href="/faqs/">FAQs</a></li><li><a href="/contact/">Contact</a></li><li><a href="/privacy/">Privacy</a></li>
      <li><a href="${site.facebook}" rel="noopener">Facebook</a></li><li><a href="${site.instagram}" rel="noopener">Instagram</a></li>
    </ul></div>
  </div>
  <p class="copy">&copy; ${year} ${esc(site.legalName)}. All rights reserved.</p>
</div></footer>
<a class="sticky-call" href="${tel}">${icons.phone} Call ${site.phoneDisplay}</a>`;

const breadcrumbs = (crumbs) => crumbs.length < 2 ? '' :
  `<nav class="crumbs" aria-label="Breadcrumb"><ol>${crumbs.map((c, i) => i === crumbs.length - 1 ? `<li aria-current="page">${esc(c.name)}</li>` : `<li><a href="${c.path}">${esc(c.name)}</a></li>`).join('')}</ol></nav>`;

const trustBar = () => `
<ul class="trust">
  <li>${icons.check}<span><strong>24/7, 365 days</strong> Nights, weekends and bank holidays</span></li>
  <li>${icons.check}<span><strong>Fixed prices</strong> Agreed before work starts</span></li>
  <li>${icons.check}<span><strong>${site.yearsExperience} years</strong> Experience in drainage</span></li>
  <li>${icons.check}<span><strong>${site.google.rating} on Google</strong> From ${site.google.count} reviews</span></li>
</ul>`;

const ctaBand = (heading = 'Need a drainage engineer now?', text = `Call us any time. We answer 24 hours a day and give you a fixed price before we start.`) => `
<section class="cta-band"><div class="wrap">
  <div><h2>${heading}</h2><p>${text}</p></div>
  <div class="cta-actions"><a class="btn btn-light" href="${tel}">${icons.phone}<span>${site.phoneDisplay}</span></a><a class="btn btn-ghost" href="/contact/">Request a quote</a></div>
</div></section>`;

const serviceCards = (list = services) => `<ul class="cards">${list.map((s) => `
  <li><a class="card" href="/services/${s.slug}/"><h3>${esc(s.name)}</h3><p>${esc(s.short)}</p><span class="more">Learn more</span></a></li>`).join('')}</ul>`;

const faqBlock = (items, heading = 'Common questions') => `
<section class="faq"><h2>${heading}</h2>${items.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</section>`;

const hero = ({ h1, lead, eyebrow }) => `
<section class="hero"><div class="wrap">
  ${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}
  <h1>${h1}</h1>
  <p class="lead">${lead}</p>
  <div class="hero-actions"><a class="btn btn-primary" href="${tel}">${icons.phone}<span>Call ${site.phoneDisplay}</span></a><a class="btn btn-ghost" href="/contact/">Request a quote</a></div>
  ${trustBar()}
</div></section>`;

const sectionsHtml = (body) => body.map((s) => `
<h2>${esc(s.h)}</h2>${s.p.map((p) => `<p>${esc(p)}</p>`).join('')}${s.list ? `<ul class="ticks">${s.list.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}`).join('');

// The form posts to a third-party form service set in site.form (GitHub Pages cannot receive forms).
// Until an endpoint is set, a call-back panel is shown instead, so nothing on the page is broken.
const hasForm = Boolean(site.form?.endpoint);
const quoteForm = () => !hasForm ? `
<div class="quote-form">
  <p><strong>The quickest way to get a price is to call.</strong> Tell us what is happening and your postcode, and we will give you a fixed price before any work starts.</p>
  <p><a class="btn btn-primary" href="${tel}">${icons.phone}<span>Call ${site.phoneDisplay}</span></a></p>
  <p class="form-note">We answer 24 hours a day, every day.</p>
</div>` : `
<form class="quote-form" name="quote" method="POST" action="${esc(site.form.endpoint)}">
  ${site.form.accessKey ? `<input type="hidden" name="access_key" value="${esc(site.form.accessKey)}">` : ''}
  <input type="hidden" name="subject" value="Website quote request">
  <input type="hidden" name="_subject" value="Website quote request">
  <input type="hidden" name="redirect" value="${abs('/thanks/')}">
  <input type="hidden" name="_next" value="${abs('/thanks/')}">
  <p class="hp"><label>Leave this empty <input name="_gotcha" tabindex="-1" autocomplete="off"></label><input type="checkbox" name="botcheck" tabindex="-1"></p>
  <div class="row"><label>Name<input name="name" autocomplete="name" required></label><label>Phone<input name="phone" type="tel" autocomplete="tel" required></label></div>
  <div class="row"><label>Email (optional)<input name="email" type="email" autocomplete="email"></label><label>Postcode<input name="postcode" autocomplete="postal-code" required></label></div>
  <label>What do you need help with?<select name="service"><option value="">Choose a service</option>${services.map((s) => `<option>${esc(s.name)}</option>`).join('')}<option>Something else</option></select></label>
  <label>Tell us what is happening<textarea name="message" rows="4"></textarea></label>
  <button class="btn btn-primary" type="submit">Send request</button>
  <p class="form-note">For anything urgent, please call <a href="${tel}">${site.phoneDisplay}</a>. We answer 24 hours a day.</p>
</form>`;

const testimonialsFor = (match) => {
  const list = site.testimonials.filter(match).slice(0, 3);
  return list.length ? `<h2>What customers say</h2>${list.map((t) => `<blockquote class="quote"><p>${esc(t.quote)}</p><footer>${esc(t.name)}${t.town ? `, ${esc(t.town)}` : ''}</footer></blockquote>`).join('')}` : '';
};
const jobsFor = (match, heading) => {
  const list = jobs.filter(match).slice(0, 4);
  return list.length ? `<h2>${heading}</h2><ul class="link-list">${list.map((j) => `<li><a href="/recent-work/${j.slug}/"><strong>${esc(j.title)}</strong></a> ${esc(j.place || area(j.area)?.name || '')}, ${fmtDate(j.date)}</li>`).join('')}</ul>` : '';
};
const blogSorted = [...posts].sort((a, b) => b.published.localeCompare(a.published));
const postCards = (list) => `<ul class="cards">${list.map((b) => `<li><a class="card" href="/blog/${b.slug}/"><h3>${esc(b.name)}</h3><p>${esc(b.intro)}</p><span class="more">Read the post</span></a></li>`).join('')}</ul>`;
// Guides and blog posts together, for "Advice" links on service pages.
const advice = [...guides.map((g) => ({ ...g, url: `/guides/${g.slug}/` })), ...posts.map((b) => ({ ...b, url: `/blog/${b.slug}/` }))];
const guideCards = (list) => `<ul class="cards">${list.map((g) => `<li><a class="card" href="/guides/${g.slug}/"><h3>${esc(g.name)}</h3><p>${esc(g.intro)}</p><span class="more">Read the guide</span></a></li>`).join('')}</ul>`;

/* ---------- page writer ---------- */
function page({ path, title, desc, crumbs = [], ld = [], body, priority = 0.6, noindex = false, fullTitle = false }) {
  const t = fullTitle ? title : `${title} | ${site.name}`;
  const graph = [businessLd(), ...(crumbs.length > 1 ? [crumbsLd(crumbs)] : []), ...ld];
  const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${abs(path)}">`}
<meta property="og:type" content="website">
<meta property="og:locale" content="en_GB">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(t)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${abs(path)}">
${site.logo ? `<meta property="og:image" content="${abs(site.logo)}">` : ''}
<meta name="twitter:card" content="summary">
${site.googleSiteVerification ? `<meta name="google-site-verification" content="${esc(site.googleSiteVerification)}">` : ''}
<meta name="theme-color" content="#14181d">
<meta name="format-detection" content="telephone=no">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>${css}</style>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>
</head>
<body>
${header(path)}
<main id="main">
${breadcrumbs(crumbs)}
${body}
</main>
${footer()}
</body>
</html>
`;
  const file = path === '/404.html' ? join(dist, '404.html') : join(dist, path, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
  if (!noindex) pages.push({ path, priority });
}

/* ---------- build ---------- */
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
if (existsSync(join(root, 'public'))) cpSync(join(root, 'public'), dist, { recursive: true });

const home = { name: 'Home', path: '/' };
const topAreas = areas.map((a) => a.name);
const homeFaqs = [faqs[1].items[0], faqs[1].items[1], faqs[1].items[2], faqs[0].items[0], faqs[1].items[3]];

// Home
page({
  path: '/', priority: 1, fullTitle: true,
  title: `Blocked Drains & Drainage Services Dorset | ${site.name} | 24/7`,
  desc: `24/7 drain unblocking, CCTV drain surveys, drain repairs and emergency plumbing across Dorset. Based in Weymouth, fixed prices, ${site.google.rating} on Google. Call ${site.phoneDisplay}.`,
  ld: [faqLd(homeFaqs)],
  body: `
${hero({
    eyebrow: `Drainage contractor in ${site.baseTown}, covering all of ${site.county}`,
    h1: 'Blocked drains and drainage services in Dorset, 24/7',
    lead: 'Sewer Surgeon unblocks, surveys and repairs drains for homes and businesses across Dorset. We answer the phone day and night, arrive fast, and agree a fixed price before we start.',
  })}
<section class="wrap section">
  <h2>Drainage and plumbing services</h2>
  <p class="section-lead">From a slow sink to a collapsed sewer pipe, one call covers it.</p>
  ${serviceCards()}
</section>
<section class="band"><div class="wrap section two-col">
  <div>
    <h2>A local drainage company you can rely on</h2>
    <p>Sewer Surgeon provides the people of Dorset with reliable drainage and plumbing services around the clock. Whether you have a blocked drain at midnight or need planned maintenance, our team is here 24 hours a day, 365 days a year.</p>
    <p>We have built our reputation on being dependable, honest and easy to deal with. Customers come back to us because we fix the problem properly, and because we treat every job, and every home, with care.</p>
    <p><a class="text-link" href="/about/">More about us</a></p>
  </div>
  <ul class="ticks boxed">
    <li><strong>More than 20 years of experience</strong> in drainage, behind every repair and installation.</li>
    <li><strong>Fast response.</strong> Our average response time is about an hour.</li>
    <li><strong>Vetted engineers</strong> who respect your property and leave no mess behind.</li>
    <li><strong>Competitive, fixed prices</strong> given before work begins.</li>
    <li><strong>Domestic, commercial and insurance work</strong> all undertaken.</li>
  </ul>
</div></section>
<section class="wrap section">
  <h2>How it works</h2>
  <ol class="steps">
    <li><h3>You call</h3><p>Ring us any time${hasForm ? ', or send the online form if it is not urgent' : ', day or night'}. You will speak to someone who knows drains.</p></li>
    <li><h3>You book</h3><p>We talk through the problem, arrange a visit to your home or business, and give you a fixed price for the work.</p></li>
    <li><h3>We fix</h3><p>A vetted engineer arrives promptly, puts the problem right, and leaves the site clean.</p></li>
  </ol>
</section>
<section class="band"><div class="wrap section">
  <h2>Areas we cover</h2>
  <p class="section-lead">Based in Weymouth and working across the county every day.</p>
  <ul class="pills">${areas.map((a) => `<li><a href="/areas/${a.slug}/">${esc(a.name)}</a></li>`).join('')}</ul>
  <p><a class="text-link" href="/areas/">See all areas</a></p>
</div></section>
<section class="wrap section two-col">
  <div class="rating-box">
    <p class="stars" aria-hidden="true">${icons.star.repeat(5)}</p>
    <p class="rating-big">${site.google.rating} out of 5</p>
    <p>Average rating from ${site.google.count} Google reviews (${site.google.asOf}).</p>
    <p><a class="text-link" href="/reviews/">Read our reviews</a></p>
  </div>
  ${faqBlock(homeFaqs)}
</section>
<section class="band"><div class="wrap section">
  <h2>Drain advice</h2>
  <p class="section-lead">Straight answers to the questions we are asked most.</p>
  ${guideCards(guides.slice(0, 3))}
  <p style="margin-top:22px"><a class="text-link" href="/guides/">All guides</a></p>
</div></section>
<section class="wrap section">
  <h2>From the blog</h2>
  <p class="section-lead">Practical posts from the van: what to do, what to avoid and when to call.</p>
  ${postCards(blogSorted.slice(0, 3))}
  <p style="margin-top:22px"><a class="text-link" href="/blog/">All blog posts</a></p>
</section>
${ctaBand()}`,
});

// Services hub
page({
  path: '/services/', priority: 0.9,
  title: 'Drainage Services Dorset | Unblocking, Surveys & Repairs',
  desc: `All Sewer Surgeon drainage and plumbing services in Dorset: blocked drains, jetting, CCTV surveys, drain repairs, lining, soakaways and 24/7 emergency plumbing.`,
  crumbs: [home, { name: 'Services', path: '/services/' }],
  body: `
${hero({ h1: 'Drainage and plumbing services in Dorset', lead: 'Everything from emergency drain unblocking to full drain replacement, for homes, businesses and insurers. Choose a service to find out more, or call and tell us what is happening.' })}
<section class="wrap section">${serviceCards()}</section>
${ctaBand('Not sure what you need?', 'Describe the problem and we will tell you what is likely to be wrong and what it will cost to fix.')}`,
});

// Service pages
for (const s of services) {
  const crumbs = [home, { name: 'Services', path: '/services/' }, { name: s.name, path: `/services/${s.slug}/` }];
  page({
    path: `/services/${s.slug}/`, priority: 0.8,
    title: s.title, desc: s.desc, crumbs,
    ld: [
      { '@type': 'Service', name: s.name, serviceType: s.name, description: s.short, url: abs(`/services/${s.slug}/`), provider: { '@id': businessId }, areaServed: { '@type': 'AdministrativeArea', name: site.county } },
      faqLd(s.faqs),
    ],
    body: `
${hero({ h1: esc(s.h1), lead: esc(s.intro) })}
<div class="wrap section with-aside">
  <article class="prose">
    ${sectionsHtml(s.body)}
    ${faqBlock(s.faqs, `${esc(s.name)}: common questions`)}
    ${testimonialsFor((t) => t.service === s.slug)}
    ${jobsFor((j) => j.service === s.slug, `Recent ${esc(s.name.toLowerCase())} jobs`)}
    <h2>${esc(s.name)} near you</h2>
    <p>We provide this service across ${site.county}, including ${areas.map((a) => `<a href="/areas/${a.slug}/">${esc(a.name)}</a>`).join(', ')}.</p>
    ${combos.filter((c) => c.service === s.slug).length ? `<p>Local pages: ${combos.filter((c) => c.service === s.slug).map((c) => `<a href="/areas/${c.area}/${c.service}/">${esc(s.name)} in ${esc(area(c.area).name)}</a>`).join(', ')}.</p>` : ''}
  </article>
  <aside>
    <div class="aside-box call-box"><h2>Speak to an engineer</h2><p>Available 24/7. Fixed price before we start.</p><a class="btn btn-primary" href="${tel}">${icons.phone}<span>${site.phoneDisplay}</span></a><a class="btn btn-outline" href="/contact/">Request a quote</a></div>
    <div class="aside-box"><h2>Related services</h2><ul>${s.related.map((r) => `<li><a href="/services/${r}/">${esc(svc(r).name)}</a></li>`).join('')}</ul><p><a class="text-link" href="/services/">All services</a></p></div>
    ${advice.filter((g) => g.related.includes(s.slug)).length ? `<div class="aside-box"><h2>Advice</h2><ul>${advice.filter((g) => g.related.includes(s.slug)).map((g) => `<li><a href="${g.url}">${esc(g.name)}</a></li>`).join('')}</ul></div>` : ''}
  </aside>
</div>
${ctaBand()}`,
  });
}

// Areas hub
page({
  path: '/areas/', priority: 0.8,
  title: 'Areas We Cover | Drainage Services Across Dorset',
  desc: `Sewer Surgeon covers all of Dorset from Weymouth, including ${topAreas.slice(0, 4).join(', ')} and more. 24/7 drain unblocking and repairs.`,
  crumbs: [home, { name: 'Areas', path: '/areas/' }],
  body: `
${hero({ h1: 'Drainage services across Dorset', lead: `We are based in ${site.baseTown} and work throughout the county every day, for emergencies and planned work alike. Pick your town for local details.` })}
<section class="wrap section">
  <ul class="cards">${areas.map((a) => `<li><a class="card" href="/areas/${a.slug}/"><h3>${esc(a.name)}</h3><p>Postcodes ${esc(a.postcodes)}. Also ${a.nearby.slice(0, 3).map(esc).join(', ')} and nearby.</p><span class="more">Drainage in ${esc(a.name)}</span></a></li>`).join('')}</ul>
  <h2>Not on the list?</h2>
  <p>If your town or village is in Dorset, we cover it. We also take on planned and commercial work further afield, in ${site.widerAreas.slice(0, -1).join(', ')} and ${site.widerAreas.at(-1)}, by arrangement. Call <a href="${tel}">${site.phoneDisplay}</a> to check.</p>
</section>
${ctaBand()}`,
});

// Area pages
const areaServices = ['blocked-drains', 'cctv-drain-surveys', 'drain-jetting', 'drain-repairs', 'drain-lining', 'emergency-plumber'];
for (const a of areas) {
  const crumbs = [home, { name: 'Areas', path: '/areas/' }, { name: a.name, path: `/areas/${a.slug}/` }];
  const aFaqs = [
    { q: `Do you cover all of ${a.name}?`, a: `Yes. We cover ${a.name} (${a.postcodes}) and the surrounding area, including ${a.nearby.slice(0, 5).join(', ')}.` },
    { q: `Do you offer emergency drain unblocking in ${a.name}?`, a: `Yes. We attend emergencies in ${a.name} 24 hours a day, 365 days a year. Call ${site.phoneDisplay} and we will give you an arrival time.` },
    { q: `Who is responsible for a blocked drain in ${a.name}?`, a: `Drains inside your boundary that serve only your property are yours. Shared drains and public sewers in ${a.name} are the responsibility of Wessex Water. If you are unsure which applies, call us and we will help you work it out.` },
  ];
  const others = areas.filter((o) => o.slug !== a.slug);
  page({
    path: `/areas/${a.slug}/`, priority: 0.7,
    title: `Blocked Drains ${a.name} | 24/7 Drain Unblocking`,
    desc: `Blocked drain in ${a.name}? 24/7 drain unblocking, CCTV surveys and repairs across ${a.postcodes}, with fixed prices. Call Sewer Surgeon on ${site.phoneDisplay}.`,
    crumbs,
    ld: [
      { '@type': 'Service', name: `Drainage services in ${a.name}`, serviceType: 'Drain unblocking and drainage repairs', url: abs(`/areas/${a.slug}/`), provider: { '@id': businessId }, areaServed: { '@type': 'City', name: a.name, containedInPlace: { '@type': 'AdministrativeArea', name: site.county } } },
      faqLd(aFaqs),
    ],
    body: `
${hero({ eyebrow: `${esc(a.name)}, ${site.county} · ${esc(a.postcodes)}`, h1: `Blocked drains and drainage services in ${esc(a.name)}`, lead: `Drain unblocking, CCTV surveys, repairs and emergency plumbing in ${esc(a.name)} and the surrounding area, 24 hours a day, with a fixed price before we start.` })}
<div class="wrap section with-aside">
  <article class="prose">
    <h2>Your local drainage engineers in ${esc(a.name)}</h2>
    ${a.local.map((p) => `<p>${esc(p)}</p>`).join('')}
    <h2>Drainage services in ${esc(a.name)}</h2>
    <ul class="link-list">${areaServices.map((sl) => `<li><a href="/services/${sl}/"><strong>${esc(svc(sl).name)}</strong></a> ${esc(svc(sl).short)}</li>`).join('')}</ul>
    <p>We also carry out ${services.filter((s) => !areaServices.includes(s.slug)).map((s) => `<a href="/services/${s.slug}/">${esc(s.name.toLowerCase())}</a>`).join(', ')}.</p>
    ${combos.filter((c) => c.area === a.slug).length ? `<p>More detail for ${esc(a.name)}: ${combos.filter((c) => c.area === a.slug).map((c) => `<a href="/areas/${c.area}/${c.service}/">${esc(svc(c.service).name.toLowerCase())} in ${esc(a.name)}</a>`).join(', ')}.</p>` : ''}
    ${testimonialsFor((t) => (t.town || '').toLowerCase() === a.name.toLowerCase())}
    ${jobsFor((j) => j.area === a.slug, `Recent jobs in ${esc(a.name)}`)}
    <h2>Places we cover around ${esc(a.name)}</h2>
    <p>${a.nearby.map(esc).join(', ')}, and everywhere in between.</p>
    ${faqBlock(aFaqs, `Drains in ${esc(a.name)}: common questions`)}
  </article>
  <aside>
    <div class="aside-box call-box"><h2>Blocked drain in ${esc(a.name)}?</h2><p>Available 24/7. Fixed price before we start.</p><a class="btn btn-primary" href="${tel}">${icons.phone}<span>${site.phoneDisplay}</span></a><a class="btn btn-outline" href="/contact/">Request a quote</a></div>
    <div class="aside-box"><h2>Other areas</h2><ul>${others.slice(0, 6).map((o) => `<li><a href="/areas/${o.slug}/">${esc(o.name)}</a></li>`).join('')}</ul><p><a class="text-link" href="/areas/">All areas</a></p></div>
  </aside>
</div>
${ctaBand(`Need a drainage engineer in ${esc(a.name)}?`)}`,
  });
}

// About
page({
  path: '/about/', priority: 0.6,
  title: 'About Us | Dorset Drainage Contractor',
  desc: `Sewer Surgeon & Plumbing Ltd is a Weymouth drainage contractor with 20+ years of experience, working for homes, businesses and insurers across Dorset.`,
  crumbs: [home, { name: 'About', path: '/about/' }],
  ld: [{ '@type': 'AboutPage', name: `About ${site.name}`, url: abs('/about/'), about: { '@id': businessId } }],
  body: `
${hero({ h1: 'About Sewer Surgeon', lead: `${esc(site.strapline)}. We are a drainage and plumbing contractor based in ${site.baseTown}, looking after homes and businesses across ${site.county}.` })}
<div class="wrap section prose narrow">
  <h2>Who we are</h2>
  <p>Sewer Surgeon &amp; Plumbing Ltd provides reliable drainage and plumbing services around the clock. Whether it is a blocked drain at midnight or planned maintenance, we are available 24 hours a day, 365 days a year.</p>
  <p>Our team is friendly and approachable, and has earned a reputation for being dependable, honest and easy to work with. People trust us because we resolve the problem properly and because we bring care and a personal touch to every job.</p>
  <h2>Who we work with</h2>
  <p>With more than 20 years of industry experience, we deliver drainage work for three kinds of customer.</p>
  <h3>Homeowners and landlords</h3>
  <p>Blocked sinks, toilets and drains, surveys before a purchase, repairs to damaged pipes, and new drainage for extensions and driveways. No job is too small.</p>
  <h3>Businesses and commercial property</h3>
  <p>Restaurants, pubs, hotels, holiday parks, shops, offices and managed blocks. We respond to emergencies and carry out planned maintenance and larger installations.</p>
  <h3>Insurers</h3>
  <p>We work closely with insurers and loss adjusters on drainage claims, providing surveys, findings and compliant repairs.</p>
  <h2>How we work</h2>
  <ul class="ticks">
    <li>We give you a fixed price before any work starts.</li>
    <li>Our engineers are carefully vetted and respect the place they are working in.</li>
    <li>We leave no mess behind.</li>
    <li>We complete repairs and installations to a high standard, and tell you plainly what we found.</li>
  </ul>
</div>
${ctaBand()}`,
});

// Reviews
page({
  path: '/reviews/', priority: 0.6,
  title: 'Customer Reviews | 5.0 on Google',
  desc: `Sewer Surgeon is rated ${site.google.rating} out of 5 on Google from ${site.google.count} reviews. Read what Dorset customers say about our drain unblocking and repairs.`,
  crumbs: [home, { name: 'Reviews', path: '/reviews/' }],
  body: `
${hero({ h1: 'What our customers say', lead: `We are rated ${site.google.rating} out of 5 from ${site.google.count} Google reviews (${site.google.asOf}). The reviews are independent and you can read every one of them.` })}
<div class="wrap section prose narrow">
  <div class="review-links">
    <a class="card" href="${site.google.url}" rel="noopener"><h3>Google reviews</h3><p class="stars" aria-hidden="true">${icons.star.repeat(5)}</p><p>${site.google.rating} out of 5 from ${site.google.count} reviews.</p><span class="more">Read on Google</span></a>
    <a class="card" href="${site.checkatradeUrl}" rel="noopener"><h3>Checkatrade reviews</h3><p>Read verified customer reviews of our work across the DT postcodes.</p><span class="more">Read on Checkatrade</span></a>
  </div>
  ${site.testimonials.length ? `<h2>In their words</h2>${site.testimonials.map((t) => `<blockquote class="quote"><p>${esc(t.quote)}</p><footer>${esc(t.name)}${t.town ? `, ${esc(t.town)}` : ''}</footer></blockquote>`).join('')}` : ''}
  <h2>Used us recently?</h2>
  <p>Reviews help other people in Dorset find a drainage company they can trust. If we have done some work for you, we would be grateful if you would <a href="${site.google.url}" rel="noopener">leave us a review on Google</a>.</p>
</div>
${ctaBand()}`,
});

// Gallery (only when media has been added)
if (site.videos.length || site.photos.length) {
  page({
    path: '/gallery/', priority: 0.4,
    title: 'Gallery | Our Drainage Work in Dorset',
    desc: 'Photos and videos of Sewer Surgeon at work: drain unblocking, CCTV inspections and repairs across Dorset.',
    crumbs: [home, { name: 'Gallery', path: '/gallery/' }],
    body: `
${hero({ h1: 'Our work', lead: 'Photos and videos from recent drainage jobs across Dorset.' })}
<div class="wrap section">
  <div class="media-grid">
    ${site.videos.map((v) => `<figure><video controls playsinline preload="metadata"${v.poster ? ` poster="${v.poster}"` : ''}><source src="${v.src}#t=0.1" type="video/mp4"></video><figcaption>${esc(v.caption || '')}</figcaption></figure>`).join('')}
    ${site.photos.map((p) => `<figure><img src="${p.src}" alt="${esc(p.caption || 'Sewer Surgeon drainage work')}" loading="lazy" width="${p.w || 800}" height="${p.h || 600}"><figcaption>${esc(p.caption || '')}</figcaption></figure>`).join('')}
  </div>
</div>
${ctaBand()}`,
  });
}

// FAQs
const allFaqs = faqs.flatMap((g) => g.items);
page({
  path: '/faqs/', priority: 0.6,
  title: 'Drain & Sewer FAQs | Who Is Responsible for Drains?',
  desc: 'Who is responsible for drains and sewers? What is a lateral drain? How much does drain unblocking cost? Straight answers from Dorset drainage engineers.',
  crumbs: [home, { name: 'FAQs', path: '/faqs/' }],
  ld: [faqLd(allFaqs)],
  body: `
${hero({ h1: 'Drain and sewer questions, answered', lead: 'Who pays for what, what to expect when you call us, and how to keep your drains running.' })}
<div class="wrap section prose narrow">
  ${faqs.map((g) => faqBlock(g.items, esc(g.group))).join('')}
  <h2>Still have a question?</h2>
  <p>Call <a href="${tel}">${site.phoneDisplay}</a> or <a href="/contact/">send us a message</a>.</p>
</div>
${ctaBand()}`,
});

// Contact
page({
  path: '/contact/', priority: 0.7,
  title: 'Contact Us | Call 07364 112150 | 24/7',
  desc: `Contact Sewer Surgeon for drain unblocking, surveys and repairs across Dorset. Call ${site.phoneDisplay} 24 hours a day or request a quote online.`,
  crumbs: [home, { name: 'Contact', path: '/contact/' }],
  ld: [{ '@type': 'ContactPage', name: `Contact ${site.name}`, url: abs('/contact/') }],
  body: `
${hero({ h1: 'Contact Sewer Surgeon', lead: 'For anything urgent, call us. We answer 24 hours a day, every day.' + (hasForm ? ' For quotes and planned work you can use the form and we will call you back.' : ' Quotes and planned work are booked by phone too.') })}
<div class="wrap section two-col">
  <div class="prose">
    <h2>Call us</h2>
    <p class="big-phone"><a href="${tel}">${site.phoneDisplay}</a></p>
    <p>24 hours a day, 365 days a year.</p>
    ${site.email ? `<h2>Email</h2><p><a href="mailto:${site.email}">${site.email}</a></p>` : ''}
    <h2>Where we work</h2>
    <p>Based in ${site.baseTown} and covering the whole of ${site.county}: ${areas.map((a) => `<a href="/areas/${a.slug}/">${esc(a.name)}</a>`).join(', ')} and the villages around them.</p>
    <h2>Find us online</h2>
    <p><a href="${site.google.url}" rel="noopener">Google</a> · <a href="${site.facebook}" rel="noopener">Facebook</a> · <a href="${site.instagram}" rel="noopener">Instagram</a></p>
  </div>
  <div><h2>Request a quote</h2>${quoteForm()}</div>
</div>`,
});

page({
  path: '/thanks/', noindex: true, title: 'Thank you', desc: 'Your message has been sent.',
  body: `<div class="wrap section prose narrow center"><h1>Thank you</h1><p>We have your message and will call you back as soon as we can. If it is urgent, please ring <a href="${tel}">${site.phoneDisplay}</a>.</p><p><a class="btn btn-primary" href="/">Back to the home page</a></p></div>`,
});

page({
  path: '/privacy/', priority: 0.2,
  title: 'Privacy Policy', desc: `How ${site.legalName} collects, uses and protects your personal information.`,
  crumbs: [home, { name: 'Privacy', path: '/privacy/' }],
  body: `<div class="wrap section prose narrow">
  <h1>Privacy policy</h1>
  <p>${esc(site.legalName)} (“we”, “us”) is the data controller for personal information collected through this website.</p>
  <h2>What we collect</h2>
  <p>When you call us or send the quote form, we collect the details you give us: your name, phone number, email address if provided, postcode, and a description of the work you need.</p>
  <h2>How we use it</h2>
  <p>We use your details only to respond to your enquiry, provide a quote, carry out the work and keep the records the law requires of a business. We do not sell your information or use it for third-party marketing.</p>
  <h2>How long we keep it</h2>
  <p>Enquiries that do not lead to work are deleted within 12 months. Records of work carried out are kept for as long as tax and legal requirements oblige us to keep them.</p>
  <h2>Cookies</h2>
  <p>This website does not set advertising or tracking cookies.</p>
  <h2>Your rights</h2>
  <p>You can ask to see, correct or delete the personal information we hold about you by calling <a href="${tel}">${site.phoneDisplay}</a>. If you are unhappy with how we have handled your information you can complain to the Information Commissioner’s Office at ico.org.uk.</p>
</div>`,
});

page({
  path: '/404.html', noindex: true, title: 'Page not found', desc: 'Page not found.',
  body: `<div class="wrap section prose narrow center"><h1>Page not found</h1><p>That page has moved or no longer exists. Try one of these instead.</p><p><a class="btn btn-primary" href="/">Home</a> <a class="btn btn-outline" href="/services/">Services</a> <a class="btn btn-outline" href="/contact/">Contact</a></p></div>`,
});

// Town + service pages
for (const c of combos) {
  const a = area(c.area); const s = svc(c.service);
  const path = `/areas/${a.slug}/${s.slug}/`;
  const crumbs = [home, { name: 'Areas', path: '/areas/' }, { name: a.name, path: `/areas/${a.slug}/` }, { name: s.name, path }];
  page({
    path, priority: 0.7, title: c.title, desc: c.desc, crumbs,
    ld: [
      { '@type': 'Service', name: `${s.name} in ${a.name}`, serviceType: s.name, url: abs(path), provider: { '@id': businessId }, areaServed: { '@type': 'City', name: a.name, containedInPlace: { '@type': 'AdministrativeArea', name: site.county } } },
      faqLd(c.faqs),
    ],
    body: `
${hero({ eyebrow: `${esc(a.name)}, ${site.county} · ${esc(a.postcodes)}`, h1: esc(c.h1), lead: esc(s.intro) })}
<div class="wrap section with-aside">
  <article class="prose">
    <h2>${esc(s.name)} in ${esc(a.name)}: what we see locally</h2>
    ${c.local.map((p) => `<p>${esc(p)}</p>`).join('')}
    ${testimonialsFor((t) => t.service === s.slug && (t.town || '').toLowerCase() === a.name.toLowerCase())}
    ${jobsFor((j) => j.service === s.slug && j.area === a.slug, `Recent jobs in ${esc(a.name)}`)}
    <h2>How the service works</h2>
    <p>${esc(s.body[0].p[0])}</p>
    <p><a class="text-link" href="/services/${s.slug}/">Full details of our ${esc(s.name.toLowerCase())} service</a></p>
    ${faqBlock([...c.faqs, ...s.faqs.slice(0, 1)], `${esc(s.name)} in ${esc(a.name)}: common questions`)}
    <h2>Areas covered</h2>
    <p>${esc(a.name)} (${esc(a.postcodes)}), including ${a.nearby.map(esc).join(', ')}.</p>
  </article>
  <aside>
    <div class="aside-box call-box"><h2>Speak to a local engineer</h2><p>Available 24/7. Fixed price before we start.</p><a class="btn btn-primary" href="${tel}">${icons.phone}<span>${site.phoneDisplay}</span></a><a class="btn btn-outline" href="/contact/">Request a quote</a></div>
    <div class="aside-box"><h2>More in ${esc(a.name)}</h2><ul><li><a href="/areas/${a.slug}/">All drainage services in ${esc(a.name)}</a></li>${combos.filter((o) => o.area === a.slug && o.service !== s.slug).map((o) => `<li><a href="/areas/${o.area}/${o.service}/">${esc(svc(o.service).name)}</a></li>`).join('')}</ul></div>
  </aside>
</div>
${ctaBand(`Need ${esc(s.name.toLowerCase())} in ${esc(a.name)}?`)}`,
  });
}

// Guides
const guidesCrumb = { name: 'Drain advice', path: '/guides/' };
page({
  path: '/guides/', priority: 0.6,
  title: 'Drain Advice & Guides', desc: 'Practical drainage advice from Dorset engineers: who is responsible for a blocked drain, why drains smell, signs of a collapsed drain and more.',
  crumbs: [home, guidesCrumb],
  body: `
${hero({ h1: 'Drain advice from working engineers', lead: 'Plain answers to the questions we are asked on the phone every week.' })}
<section class="wrap section">${guideCards(guides)}</section>
${ctaBand()}`,
});
for (const g of guides) {
  const path = `/guides/${g.slug}/`;
  page({
    path, priority: 0.6, title: g.title, desc: g.desc, crumbs: [home, guidesCrumb, { name: g.name, path }],
    ld: [{ '@type': 'Article', headline: g.name, description: g.desc, datePublished: g.published, dateModified: g.updated || g.published, mainEntityOfPage: abs(path), author: { '@id': businessId }, publisher: { '@id': businessId } }],
    body: `
<section class="hero"><div class="wrap"><h1>${esc(g.name)}</h1><p class="lead">${esc(g.intro)}</p><p class="byline">By the ${esc(site.name)} team · ${fmtDate(g.updated || g.published)}</p></div></section>
<div class="wrap section with-aside">
  <article class="prose">
    ${sectionsHtml(g.body)}
    <h2>Related services</h2>
    <ul class="link-list">${g.related.map((r) => `<li><a href="/services/${r}/"><strong>${esc(svc(r).name)}</strong></a> ${esc(svc(r).short)}</li>`).join('')}</ul>
  </article>
  <aside>
    <div class="aside-box call-box"><h2>Need a hand?</h2><p>Available 24/7. Fixed price before we start.</p><a class="btn btn-primary" href="${tel}">${icons.phone}<span>${site.phoneDisplay}</span></a><a class="btn btn-outline" href="/contact/">Request a quote</a></div>
    <div class="aside-box"><h2>More advice</h2><ul>${guides.filter((o) => o.slug !== g.slug).map((o) => `<li><a href="/guides/${o.slug}/">${esc(o.name)}</a></li>`).join('')}</ul></div>
  </aside>
</div>
${ctaBand()}`,
  });
}

// Recent work (only once real jobs have been added to src/jobs.mjs)
if (jobs.length) {
  const sorted = [...jobs].sort((x, y) => y.date.localeCompare(x.date));
  const workCrumb = { name: 'Recent work', path: '/recent-work/' };
  page({
    path: '/recent-work/', priority: 0.6,
    title: 'Recent Drainage Work in Dorset', desc: 'Recent drain unblocking, survey and repair jobs completed by Sewer Surgeon across Dorset, with what we found and how we fixed it.',
    crumbs: [home, workCrumb],
    body: `
${hero({ h1: 'Recent work', lead: 'A selection of recent jobs: what the problem was, what we found and how we fixed it.' })}
<section class="wrap section"><ul class="cards">${sorted.map((j) => `<li><a class="card" href="/recent-work/${j.slug}/"><h3>${esc(j.title)}</h3><p>${esc(j.place || area(j.area)?.name || '')} · ${fmtDate(j.date)}</p><span class="more">Read more</span></a></li>`).join('')}</ul></section>
${ctaBand()}`,
  });
  for (const j of sorted) {
    const a = area(j.area); const s = svc(j.service); const path = `/recent-work/${j.slug}/`;
    page({
      path, priority: 0.5, title: j.title, desc: `${j.problem}`.slice(0, 155), crumbs: [home, workCrumb, { name: j.title, path }],
      ld: [{ '@type': 'Article', headline: j.title, datePublished: j.date, mainEntityOfPage: abs(path), author: { '@id': businessId }, publisher: { '@id': businessId }, ...(j.photos?.length ? { image: j.photos.map((p) => abs(p.src)) } : {}) }],
      body: `
<section class="hero"><div class="wrap"><h1>${esc(j.title)}</h1><p class="byline">${esc(j.place || a?.name || '')} · ${fmtDate(j.date)}</p></div></section>
<div class="wrap section prose narrow">
  <h2>The problem</h2><p>${esc(j.problem)}</p>
  <h2>What we did</h2><p>${esc(j.fix)}</p>
  ${j.result ? `<h2>The result</h2><p>${esc(j.result)}</p>` : ''}
  ${j.photos?.length ? `<div class="media-grid">${j.photos.map((p) => `<figure><img src="${p.src}" alt="${esc(p.alt || j.title)}" loading="lazy" width="${p.w || 1200}" height="${p.h || 900}"></figure>`).join('')}</div>` : ''}
  <p>${s ? `Service: <a href="/services/${s.slug}/">${esc(s.name)}</a>. ` : ''}${a ? `Area: <a href="/areas/${a.slug}/">${esc(a.name)}</a>.` : ''}</p>
</div>
${ctaBand()}`,
    });
  }
}

// Blog
const blogCrumb = { name: 'Blog', path: '/blog/' };
page({
  path: '/blog/', priority: 0.6,
  title: 'Drainage Blog | Tips From Dorset Drain Engineers', fullTitle: true,
  desc: 'The Sewer Surgeon blog: practical drainage and plumbing tips from working engineers in Dorset. Blocked toilets, flooding drains, wipes, extensions and more.',
  crumbs: [home, blogCrumb],
  ld: [{ '@type': 'Blog', '@id': abs('/blog/') + '#blog', name: `${site.name} blog`, url: abs('/blog/'), publisher: { '@id': businessId }, blogPost: blogSorted.map((b) => ({ '@type': 'BlogPosting', headline: b.name, url: abs(`/blog/${b.slug}/`), datePublished: b.published })) }],
  body: `
${hero({ h1: 'The Sewer Surgeon blog', lead: 'Practical drainage and plumbing advice from engineers who clear drains across Dorset every day.' })}
<section class="wrap section">
  <ul class="cards">${blogSorted.map((b) => `<li><a class="card" href="/blog/${b.slug}/"><h3>${esc(b.name)}</h3><p class="post-date">${fmtDate(b.published)}</p><p>${esc(b.intro)}</p><span class="more">Read the post</span></a></li>`).join('')}</ul>
</section>
<section class="band"><div class="wrap section">
  <h2>Drain advice guides</h2>
  <p class="section-lead">Longer answers to the questions we are asked most.</p>
  ${guideCards(guides)}
</div></section>
${ctaBand()}`,
});
for (const b of posts) {
  const path = `/blog/${b.slug}/`;
  const others = blogSorted.filter((o) => o.slug !== b.slug);
  page({
    path, priority: 0.6, title: b.title, desc: b.desc, crumbs: [home, blogCrumb, { name: b.name, path }],
    ld: [{ '@type': 'BlogPosting', headline: b.name, description: b.desc, datePublished: b.published, dateModified: b.updated || b.published, mainEntityOfPage: abs(path), isPartOf: { '@id': abs('/blog/') + '#blog' }, ...(site.logo ? { image: abs(site.logo) } : {}), author: { '@id': businessId }, publisher: { '@id': businessId } }],
    body: `
<section class="hero"><div class="wrap"><h1>${esc(b.name)}</h1><p class="lead">${esc(b.intro)}</p><p class="byline">By the ${esc(site.name)} team · ${fmtDate(b.updated || b.published)}</p></div></section>
<div class="wrap section with-aside">
  <article class="prose">
    ${sectionsHtml(b.body)}
    <h2>Related services</h2>
    <ul class="link-list">${b.related.map((r) => `<li><a href="/services/${r}/"><strong>${esc(svc(r).name)}</strong></a> ${esc(svc(r).short)}</li>`).join('')}</ul>
  </article>
  <aside>
    <div class="aside-box call-box"><h2>Need a hand?</h2><p>Available 24/7. Fixed price before we start.</p><a class="btn btn-primary" href="${tel}">${icons.phone}<span>${site.phoneDisplay}</span></a><a class="btn btn-outline" href="/contact/">Request a quote</a></div>
    <div class="aside-box"><h2>More from the blog</h2><ul>${others.map((o) => `<li><a href="/blog/${o.slug}/">${esc(o.name)}</a></li>`).join('')}</ul></div>
    <div class="aside-box"><h2>Advice guides</h2><ul>${guides.map((o) => `<li><a href="/guides/${o.slug}/">${esc(o.name)}</a></li>`).join('')}</ul></div>
  </aside>
</div>
${ctaBand()}`,
  });
}

// Old GoDaddy addresses. GitHub Pages has no server redirects, so each gets a small page that
// forwards at once and names the new address as canonical (Google treats this as a redirect).
const oldUrls = {
  'our-services': '/services/',
  'contact-us': '/contact/',
  'who-we-work-with': '/about/',
  'photo-gallery': existsSync(join(dist, 'gallery')) ? '/gallery/' : '/',
  'video-gallery': existsSync(join(dist, 'gallery')) ? '/gallery/' : '/',
};
for (const [from, to] of Object.entries(oldUrls)) {
  writeFileSync(join(dist, `${from}.html`), `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8">
<title>Page moved | ${esc(site.name)}</title>
<link rel="canonical" href="${abs(to)}">
<meta http-equiv="refresh" content="0; url=${to}">
</head><body><p>This page has moved to <a href="${to}">${abs(to)}</a>.</p></body></html>
`);
}

// sitemap + robots
writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${abs(p.path)}</loc><lastmod>${today}</lastmod><priority>${p.priority}</priority></url>`).join('\n')}
</urlset>
`);
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${abs('/sitemap.xml')}\n`);

console.log(`Built ${pages.length} indexable pages into dist/`);
