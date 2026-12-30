const { esc, icon, tel, mail, quote, site } = require('./layout');
const fs = require('fs'), path = require('path');
const dims = require('./photo-sizes.json');
const productFile = (p) => `${p.slug}-insurance.html`;

const photo = ([n, caption]) => `<figure><img src="Assets/web/site-${n}.webp" width="${dims[n][0]}" height="${dims[n][1]}" alt="" loading="lazy"><figcaption>${caption}</figcaption></figure>`;
const captionFor = (n) => site.photos.find((p) => p[0] === n);
const head = (h1, lead, extra = '') => `<section class="page-head"><div class="wrap"><h1>${h1}</h1><p class="lead">${lead}</p>${extra}</div></section>`;
const talk = (h2 = 'Talk to us before you buy.', product) => `<section class="talk"><div class="wrap talk-grid">
  <h2>${h2}</h2>
  <div><p>Tell us what you need to insure and we will come back with options.</p>
  <p class="actions"><a class="button" href="${quote(product)}">Get a quote</a>${tel('button ghost', `${icon('phone')}<span>Call ${site.phone.display}</span>`)}</p></div>
</div></section>`;
const draft = site.legalApproved ? '' : '<p class="draft" role="note"><strong>Draft.</strong> This page has not been approved yet and may change.</p>';
const insurers = `<ul class="insurers">${site.insurers.map(([f, name]) => f
  ? `<li><img src="Assets/web/insurer-${f}.webp" alt="${esc(name)}" loading="lazy"></li>` : `<li><span>${name}</span></li>`).join('')}</ul>`;
const team = [
  ['nalin', 'Mr. Nalin Dharmasinghe', 'Chairman and Managing Director'], ['wasantha', 'Dr. Wasantha Warnasuriya', 'Chief Executive Officer'],
  ['lalith', 'Mr. Lalith Dharmasinghe', 'Director'], ['pavithra', 'Mrs. Pavithra Colombage', 'Director'],
];
const person = ([id, name, role]) => `<figure class="person"><img src="Assets/web/team-${id}.webp" width="720" height="720" alt="${name}" loading="lazy"><figcaption><strong>${name}</strong>${role}</figcaption></figure>`;

const home = {
  file: 'index.html', title: 'Insurance brokers in Colombo since 2007 | GIBS',
  description: 'Global Insurance Brokers & Services compares terms from registered Sri Lankan insurers, arranges your cover and helps you when you claim.',
  body: `<section class="hero">
  <canvas class="island" aria-hidden="true"></canvas>
  <div class="wrap hero-copy">
    <h1>Insurance brokers in Colombo since ${site.founded}.</h1>
    <p>We compare terms from registered Sri Lankan insurers, arrange your cover and help you when you claim.</p>
    <p class="actions"><a class="button light" href="${quote()}">Get a quote</a>${tel('button ghost', `${icon('phone')}<span>${site.phone.display}</span>`)}</p>
  </div>
  <a class="pin" href="contact.html#map"><span>${site.address.street}<br>${site.address.city}</span></a>
</section>

<section class="products wrap" aria-labelledby="products-h">
  <h2 id="products-h">What do you need to insure?</h2>
  <div class="product-list">
    ${site.products.map((p, i) => `<details name="product"${i === 0 ? ' open' : ''}>
      <summary><span class="p-icon">${icon(p.icon)}</span><h3>${p.name}</h3><span class="chev">${icon('chevron-down')}</span></summary>
      <div class="p-body"><p>${p.lead}</p><ul>${p.covers.map((c) => `<li>${c[0]}</li>`).join('')}</ul>
      <p class="actions"><a class="button" href="${productFile(p)}">See ${p.name.toLowerCase()}</a><a class="text-link" href="${quote(p)}">Get a quote</a></p></div>
    </details>`).join('\n    ')}
  </div>
</section>

<section class="broker"><div class="wrap broker-grid">
  <h2>An insurer sells its own policies. A broker works through many.</h2>
  <ol>
    <li><h3>You tell us what matters</h3><p>We go through what you own, what you do and what could go wrong.</p></li>
    <li><h3>We ask the insurers</h3><p>We compare the terms they offer and explain the differences, so you can choose with your needs and budget in mind.</p></li>
    <li><h3>We stay for the claim</h3><p>When something happens, you call us. We guide you through the process.</p></li>
  </ol>
</div></section>

<section class="sites" aria-labelledby="sites-h">
  <div class="wrap sites-head"><h2 id="sites-h">From tunnels to island airstrips.</h2><p>Photos from our own project gallery. Construction, machinery and erection risks need careful cover, and we arrange it. <a href="engineering-insurance.html">See engineering insurance</a></p></div>
  <div class="film" tabindex="0" role="region" aria-label="Project photos, scroll sideways">${site.photos.map(photo).join('')}</div>
</section>

<section class="wrap partners" aria-labelledby="partners-h">
  <h2 id="partners-h">Insurers we work with</h2>
  ${insurers}
</section>

<section class="claim-band"><div class="wrap claim-grid">
  <h2>Something happened? Call us first.</h2>
  <div>${tel('big-tel')}<p>Then follow our <a href="claims.html">claims checklist</a>. It tells you what to do, what to photograph and what to keep.</p></div>
</div></section>

<section class="wrap people" aria-labelledby="people-h">
  <div class="people-head"><h2 id="people-h">The people behind your policy</h2><p>Our chairman was President of the Sri Lanka Insurance Brokers Association from 2019 to 2021. <a href="about.html">Meet the company</a></p></div>
  <div class="people-grid">${team.map(person).join('')}</div>
</section>

${talk('Live your life. We will look after the rest.')}`,
};

const services = {
  file: 'services.html', title: 'Insurance for business, home and vehicles | GIBS Colombo',
  description: 'Motor, property, engineering, medical, group and liability insurance arranged by a registered broker in Colombo.',
  body: `${head('Six kinds of insurance, one broker.', 'Choose what you want to insure to see what can be covered and what we need for a quote.')}
<section class="wrap service-rows">
  ${site.products.map((p) => `<article id="${p.slug}"><span class="p-icon">${icon(p.icon)}</span><div><h2><a href="${productFile(p)}">${p.name}</a></h2><p>${p.lead}</p></div><ul>${p.covers.map((c) => `<li>${c[0]}</li>`).join('')}</ul><a class="button small" href="${quote(p)}">Get a quote<span class="sr"> for ${p.name.toLowerCase()}</span></a></article>`).join('\n  ')}
</section>
${talk('Not sure what you need?')}`,
};

const productPages = site.products.map((p) => ({
  file: productFile(p), product: p, title: `${p.title} | GIBS`, description: `${p.lead} Arranged by ${site.name}, Colombo.`.slice(0, 200),
  body: `${head(p.name, p.lead, `<p class="actions"><a class="button light" href="${quote(p)}">Get a quote</a>${tel('button ghost', `${icon('phone')}<span>${site.phone.display}</span>`)}</p><span class="head-icon">${icon(p.icon)}</span>`)}
<section class="wrap cover-grid">
  <div><h2>What can be covered</h2><ul class="covers">${p.covers.map(([n, d]) => `<li><strong>${n}</strong>${d ? `<span>${d}</span>` : ''}</li>`).join('')}</ul><p class="fine">Cover, limits and exclusions depend on the insurer and the policy you choose. We will go through them with you.</p></div>
  <aside class="ready"><h2>For a faster quote</h2><p>Have these ready if you can:</p><ul class="ticks">${p.ready.map((r) => `<li>${icon('check')}${r}</li>`).join('')}</ul></aside>
</section>
${p.photos ? `<section class="wrap work-photos" aria-label="Project photos">${p.photos.map((n) => photo(captionFor(n))).join('')}</section>` : ''}
<section class="wrap other"><h2>Other insurance</h2><ul>${site.products.filter((o) => o !== p).map((o) => `<li><a href="${productFile(o)}">${icon(o.icon)}<span>${o.name}</span></a></li>`).join('')}</ul></section>
${talk('Ask us for terms.', p)}`,
}));

const about = {
  file: 'aboutus.html', title: 'About Global Insurance Brokers & Services, Colombo',
  description: 'An insurance broker incorporated in Sri Lanka on 10 July 2007. Meet the leadership team and see our credentials.',
  body: `${head('With us, you are never alone.', `${esc(site.name)} was incorporated on 10 July 2007. Our team has been serving the insurance industry for over 20 years.`)}
<section class="wrap about-intro"><h2>What we do</h2><div><p>We are insurance brokers for companies and individuals. We compare terms from insurers registered with the regulator, help you choose, and stay with you when you claim.</p>
<h3>Our credentials</h3><ul class="ticks"><li>${icon('check')}<span>Insurance Regulatory Commission of Sri Lanka (<a href="https://ircsl.gov.lk/insurance-brokers/">check the broker register</a>)</span></li><li>${icon('check')}Sri Lanka Insurance Brokers Association</li><li>${icon('check')}National Chamber of Commerce of Sri Lanka</li></ul></div></section>
<section class="chairman"><div class="wrap chairman-grid">
  <img src="Assets/web/team-nalin.webp" width="720" height="720" alt="Mr. Nalin Dharmasinghe">
  <div><h2>Mr. Nalin Dharmasinghe</h2><p class="role">Chairman and Managing Director</p>
  <p>Mr. Dharmasinghe has over 27 years of experience in insurance and has held senior positions in several leading insurance companies in Sri Lanka. He was President of the Sri Lanka Insurance Brokers Association (SLIBA) from 2019 to 2021.</p>
  <p>That background gives him an in-depth knowledge of how insurers and underwriters work. He also maintains strong relationships with overseas reinsurers, which helps when reinsurance has to be negotiated.</p>
  <p>He is a Fellow of the Chartered Institute of Marketing, UK, and holds an MBA from the Australian Institute of Business Studies and a BSc in Double Mathematics from the University of Colombo.</p></div>
</div></section>
<section class="wrap people"><h2>Leadership</h2><div class="people-grid three">${team.slice(1).map(person).join('')}</div></section>
<section class="wrap principles"><h2>What we hold ourselves to</h2><dl>
  <div><dt>Vision</dt><dd>To earn our customers’ enthusiasm through continuous improvement driven by the integrity, teamwork, dedication and innovation of GIBS people.</dd></div>
  <div><dt>Mission</dt><dd>To provide businesses and individuals with the insurance products and knowledge that fulfil their needs at the right price.</dd></div>
  <div><dt>Commitment</dt><dd>Our friendly, knowledgeable and professional staff will help inspire, educate and solve problems for our customers. We are there to safeguard your interests.</dd></div>
</dl></section>
<section class="sites"><div class="wrap sites-head"><h2>Project gallery</h2></div><div class="film" tabindex="0" role="region" aria-label="Project photos, scroll sideways">${site.photos.map(photo).join('')}</div></section>
${talk()}`,
};

const field = (id, label, attrs, hint = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" name="${id}" ${attrs}>${hint}<p class="error" id="${id}-error" hidden></p></div>`;
const contact = {
  file: 'contact.html', title: 'Contact GIBS insurance brokers, Cotta Road, Colombo 08',
  description: `Call ${site.phone.display}, email or send an enquiry to ${site.name}, 89 1/1 Cotta Road, Colombo 08.`,
  body: `${head('Tell us what you want to insure.', 'Call, email or fill in the form. We are at 89 1/1, Cotta Road, Colombo 08.', `<p class="actions">${tel('button light', `${icon('phone')}<span>${site.phone.display}</span>`)}${mail('button ghost', `${icon('mail')}<span>${site.email}</span>`)}</p>`)}
<section class="wrap contact-grid" id="enquiry">
  <form class="enquiry" action="${site.formEndpoint || 'mailto:' + site.email}" method="post"${site.formEndpoint ? ' data-endpoint' : ' enctype="text/plain"'} data-email="${site.email}">
    <h2>Your enquiry</h2>
    <div class="field"><label for="product">What is it about?</label><select id="product" name="product"><option value="">General question</option>${site.products.map((p) => `<option value="${p.slug}">${p.name}</option>`).join('')}<option value="claim">A claim</option></select></div>
    ${field('name', 'Name', 'type="text" autocomplete="name" required')}
    ${field('email', 'Email', 'type="email" autocomplete="email" required')}
    ${field('phone', 'Phone number <span>(optional)</span>', 'type="tel" autocomplete="tel"')}
    <div class="field"><label for="message">Message</label><textarea id="message" name="message" rows="5" required></textarea><p class="error" id="message-error" hidden></p></div>
    <div class="trap" aria-hidden="true"><label for="website">Leave this empty</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div>
    <p class="fine">We use these details only to answer your enquiry and arrange insurance you ask for. Please leave out medical details and ID numbers. See our <a href="privacy.html">privacy policy</a>.</p>
    <button class="button" type="submit">${site.formEndpoint ? 'Send enquiry' : 'Write email'}</button>
    ${site.formEndpoint ? '' : '<p class="fine">This opens your email app with the message filled in. You press send there.</p>'}
    <div class="form-status" role="status"></div>
  </form>
  <div class="place" id="map"><h2>Our office</h2><address>${site.address.street}<br>${site.address.city}<br>${site.address.country}</address>
    <div class="map"><button class="button" type="button" data-map="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3960.8051519607607!2d79.87893947480961!3d6.913885393085626!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3ae2597548972a81%3A0xbae7315ea98bd5df!2sGlobal%20Insurance%20Brokers%20%26%20Services%20(Pvt)%20Ltd!5e0!3m2!1sen!2slk!4v1752404442974!5m2!1sen!2slk">${icon('map-pin')}<span>Show map</span></button><p class="fine">The map comes from Google, which may set cookies.</p></div>
    <p><a class="text-link" href="https://www.google.com/maps/search/?api=1&amp;query=Global%20Insurance%20Brokers%20%26%20Services%20(Pvt)%20Ltd%2C%20Cotta%20Road%2C%20Colombo">Open in Google Maps</a></p></div>
</section>`,
};

const claims = {
  file: 'claims.html', title: 'How to make an insurance claim | GIBS Colombo', description: 'What to do straight after an accident, fire, theft or injury, what to photograph and keep, and whom to call.',
  body: `${head('Something happened? Start here.', 'Make sure everyone is safe, then call us. We will guide you through the claim.', `<p class="actions">${tel('button light', `${icon('phone')}<span>Call ${site.phone.display}</span>`)}</p>`)}
<div class="wrap prose steps">${draft}
<ol>
<li><h2>Make people safe</h2><p>Get medical help first if anyone is hurt. Stop further damage only if you can do it safely.</p></li>
<li><h2>Report it</h2><p>Call us and your insurer as soon as you can. Your policy may set a time limit. Report theft, serious road accidents and malicious damage to the police.</p></li>
<li><h2>Record what you see</h2><p>Photograph the damage and the wider scene. For a road accident, note the other driver’s name, phone number, vehicle number and insurer.</p></li>
<li><h2>Wait before you repair</h2><p>Keep damaged items and do not start permanent repairs until the insurer agrees. An assessor may need to see them.</p></li>
<li><h2>Send the papers</h2><p>Keep receipts, repair estimates, medical bills and any police report. We will tell you which ones your insurer needs.</p></li>
</ol>
<h2>Who decides the claim?</h2><p>The insurer decides, based on the policy. We are your broker: we help you prepare the claim and follow it up. If you are unhappy with the result, see <a href="complaints.html">how to complain</a>.</p></div>`,
};
const complaints = {
  file: 'complaints.html', title: 'How to make a complaint | GIBS Colombo', description: 'How to complain about our service or an insurer’s decision, with contact details for the regulator and the Insurance Ombudsman.',
  body: `${head('Tell us what went wrong.', 'Start with us or your insurer. If that does not settle it, you can go further.')}
<div class="wrap prose">${draft}
<h2>About our service</h2><p>Call ${tel()} or write to ${mail()}. Include your name, policy number if you have one, and what you would like us to do.</p>
<h2>About an insurer’s decision</h2><p>Write to the insurer first and keep a copy. We can help you set out the facts.</p>
<h2>If you are not satisfied</h2><p>You can take a complaint about an insurer to either of these bodies.</p>
<div class="bodies"><section><h3>Insurance Regulatory Commission of Sri Lanka</h3><p>Director – Investigation<br>Level 11, East Tower, World Trade Centre, Colombo 01</p><p>Complaints: <a href="tel:+94112335167">+94 11 233 5167</a><br><a href="https://ircsl.gov.lk/policyholder-complaints/">Complaints procedure and form</a></p></section>
<section><h3>Insurance Ombudsman Sri Lanka</h3><p>No. 143A, Vajira Road, Colombo 05</p><p><a href="tel:+94112505542">+94 11 250 5542</a><br><a href="mailto:info@insuranceombudsman.lk">info@insuranceombudsman.lk</a><br><a href="https://insuranceombudsman.lk/">insuranceombudsman.lk</a></p></section></div></div>`,
};
const privacy = {
  file: 'privacy.html', title: 'Privacy policy | GIBS', description: `How ${site.name} uses personal details sent through this website.`,
  body: `${head('Privacy policy', `What ${esc(site.name)} does with the details you send us.`)}
<div class="wrap prose">${draft}
<h2>Who we are</h2><p>${esc(site.name)}, ${site.address.street}, ${site.address.city}, ${site.address.country}, decides how your details are used. For any question about them, write to ${mail()} or call ${tel()}.</p>
<h2>What we collect</h2><p>When you contact us we receive your name, email address, phone number if you give it, and whatever you write. If you ask for a quote or make a claim, we may need more details, and we will tell you why.</p>
<h2>Why we use it</h2><p>To answer you, to ask insurers for terms at your request, to arrange and look after your insurance, to help with claims, and to meet our legal duties.</p>
<h2>Who sees it</h2><p>Our staff, and the insurers we approach for you. Other people involved in a claim, such as assessors, may need some of it. Our email runs on Google’s service. We do not sell your details.</p>
<h2>How long we keep it</h2><p>Only as long as we need it for the purposes above, or as long as the law requires.</p>
<h2>This website</h2><p>${site.formEndpoint ? 'The enquiry form sends your message to us through a form service.' : 'The enquiry form does not store anything. It opens your own email app, and nothing reaches us until you press send.'} We set no cookies and use no visitor tracking. The site is hosted by GitHub, which may log your IP address for security. The map loads from Google only if you press “Show map”.</p>
<h2>Your choices</h2><p>You can ask to see, correct or delete the details we hold about you, or withdraw your consent. We may have to keep some records by law. Sri Lanka’s <a href="https://www.dpa.gov.lk/">Data Protection Authority</a> oversees the Personal Data Protection Act.</p></div>`,
};
const terms = {
  file: 'terms.html', title: 'Website terms | GIBS', description: `Terms for using the ${site.name} website.`,
  body: `${head('Website terms', 'The terms for using this website. Your insurance is governed by your policy, not by this page.')}
<div class="wrap prose">${draft}
<h2>About this site</h2><p>This site belongs to ${esc(site.name)}. We are an insurance broker, not an insurer.</p>
<h2>General information only</h2><p>The pages here describe types of insurance in general. They are not an offer of insurance or advice for your situation. Your cover, limits and exclusions are set out in the policy issued by the insurer.</p>
<h2>Enquiries</h2><p>Sending an enquiry does not start any cover. Cover begins only when the insurer confirms it.</p>
<h2>Links and logos</h2><p>We link to other websites but do not control them. Insurers’ names and logos belong to their owners.</p>
<h2>Law</h2><p>These terms follow the laws of Sri Lanka. Questions? Write to ${mail()}.</p></div>`,
};
const missing = { file: '404.html', noindex: true, title: 'Page not found | GIBS', description: 'This page does not exist.',
  body: `${head('We cannot find that page.', 'The address may be wrong, or the page has moved.', '<p class="actions"><a class="button light" href="index.html">Go to the homepage</a><a class="button ghost" href="contact.html">Contact us</a></p>')}` };

module.exports = [home, services, ...productPages, about, contact, claims, complaints, privacy, terms, missing];
if (!site.legalApproved) for (const p of [claims, complaints, privacy, terms]) p.noindex = true;
