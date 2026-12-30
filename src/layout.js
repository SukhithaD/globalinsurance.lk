const fs = require('fs'), path = require('path');
const site = require('./site');

const esc = (s) => String(s).replace(/&(?!#?\w+;)/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const icon = (name) => fs.readFileSync(path.join(__dirname, 'icons', name + '.svg'), 'utf8')
  .replace(/<!--[\s\S]*?-->\s*/, '').replace(/class="[^"]*"/, 'class="icon" aria-hidden="true"').replace(/\s*\n\s*/g, ' ').trim();
const tel = (cls = '', label = site.phone.display) => `<a class="${cls}" href="tel:${site.phone.link}">${label}</a>`;
const mail = (cls = '', label = site.email) => `<a class="${cls}" href="mailto:${site.email}">${label}</a>`;
const quote = (p) => p ? `contact.html?product=${p.slug}#enquiry` : 'contact.html#enquiry';

const nav = [['services.html', 'Insurance'], ['claims.html', 'Claims'], ['about.html', 'About'], ['contact.html', 'Contact']];

const schema = {
  '@context': 'https://schema.org', '@type': 'InsuranceAgency', name: site.name, url: site.url + '/',
  logo: site.url + '/Assets/logo.jpg', image: site.url + '/Assets/web/share.png', telephone: site.phone.link, email: site.email,
  foundingDate: '2007-07-10', areaServed: 'LK',
  address: { '@type': 'PostalAddress', streetAddress: site.address.street, addressLocality: site.address.city, addressCountry: 'LK' },
};

function layout(page) {
  // "about" keeps its existing address (aboutus.html) so old links and search results still work.
  const fix = (html) => html.replace(/href="about\.html/g, 'href="aboutus.html');
  const canonical = `${site.url}/${page.file === 'index.html' ? '' : page.file}`;
  const base = page.file === '404.html' ? '<base href="/">\n' : '';
  const current = (href) => {
    const f = href.replace('about.html', 'aboutus.html');
    return f === page.file || (f === 'services.html' && page.product) ? ' aria-current="page"' : '';
  };
  const connect = site.formEndpoint ? ' ' + new URL(site.formEndpoint).origin : '';
  return fix(`<!DOCTYPE html>
<!-- Built from src/ by "npm run build". Edit the files in src/, not this one. -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${base}<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data:; frame-src https://www.google.com; connect-src 'self'${connect}; object-src 'none'; base-uri 'self'; form-action 'self' mailto:${connect}">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
${page.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${canonical}">`}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${site.url}/Assets/web/share.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#092df0">
<link rel="icon" type="image/png" href="Assets/web/icon-180.png">
<link rel="apple-touch-icon" href="Assets/web/icon-180.png">
<link rel="preload" href="Assets/fonts/poppins-v23-latin-600.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="styles.css">
<script src="script.js" defer></script>${page.file === 'index.html' ? `
<script src="island.js" defer></script>
<script type="application/ld+json">${JSON.stringify(schema)}</script>` : ''}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="header">
  <div class="wrap header-row">
    <a class="brand" href="index.html"><img src="Assets/web/logo.webp" width="599" height="147" alt="${esc(site.name)}, home"></a>
    <nav class="nav" id="menu" aria-label="Main">
      ${nav.map(([h, t]) => `<a href="${h}"${current(h)}>${t}</a>`).join('\n      ')}
    </nav>
    <a class="button small" href="${quote(page.product)}">Get a quote</a>
    <button class="menu-button" type="button" aria-expanded="false" aria-controls="menu"><span class="open">${icon('menu')}</span><span class="shut">${icon('x')}</span><span class="sr">Menu</span></button>
  </div>
</header>
<main id="main">
${page.body}
</main>
<footer class="footer">
  <div class="wrap footer-grid">
    <div class="footer-brand">
      <img src="Assets/web/mark.webp" width="558" height="429" alt="" loading="lazy">
      <p>${esc(site.name)}<br>Insurance brokers since ${site.founded}</p>
    </div>
    <nav aria-label="Insurance"><h2>Insurance</h2><ul>${site.products.map((p) => `<li><a href="${p.slug}-insurance.html">${p.name}</a></li>`).join('')}</ul></nav>
    <nav aria-label="Help"><h2>Help</h2><ul><li><a href="claims.html">Make a claim</a></li><li><a href="complaints.html">Make a complaint</a></li><li><a href="about.html">About us</a></li><li><a href="contact.html">Contact</a></li></ul></nav>
    <div><h2>Contact</h2><ul><li>${tel()}</li><li>${mail()}</li><li><address>${site.address.street},<br>${site.address.city}, ${site.address.country}</address></li></ul></div>
  </div>
  <div class="wrap footer-end"><p>© ${site.founded}–<span data-year>${new Date().getFullYear()}</span> ${esc(site.name)}</p><p><a href="privacy.html">Privacy policy</a><a href="terms.html">Terms</a></p></div>
</footer>
</body>
</html>
`);
}
module.exports = { layout, esc, icon, tel, mail, quote, site };
