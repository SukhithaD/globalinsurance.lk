// Contact: the enquiry form, and the car that drives up to the office.
const $ = <T extends Element>(q: string) => document.querySelector<T>(q)!;
const still = matchMedia('(prefers-reduced-motion: reduce)'), form = $<HTMLFormElement>('.ct-card form'), card = $<HTMLElement>('.ct-card'), done = $<HTMLElement>('.ct-done'), trouble = $<HTMLElement>('.ct-trouble');
const fields = [...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('.ct-field :is(input, textarea)')], button = $<HTMLButtonElement>('.ct-send button');
form.noValidate = true; // the browser's own bubbles are replaced by notes that stay next to the field

/* Someone who comes from "Get a Quote" finds the service already chosen. What has been written survives a reload, on this device only. */
const wanted = new URLSearchParams(location.search).get('service'), KEY = 'gibs-enquiry';
const picked = () => form.querySelector<HTMLInputElement>('[name="service"]:checked');
try { const old = JSON.parse(sessionStorage.getItem(KEY) ?? '{}'); for (const f of fields) if (!f.value && old[f.name]) f.value = old[f.name]; if (old.service && !picked()) { const r = [...form.querySelectorAll<HTMLInputElement>('[name="service"]')].find((x) => x.value === old.service); if (r) r.checked = true; } } catch { /* no storage: nothing is remembered */ }
if (wanted) { const r = form.querySelector<HTMLInputElement>(`[name="service"][data-id="${CSS.escape(wanted)}"]`); if (r) r.checked = true; }
const answers = () => Object.fromEntries([...fields.map((f) => [f.name, f.value.trim()]), ['service', picked()?.value ?? '']]) as Record<'name' | 'email' | 'phone' | 'message' | 'service', string>;
form.addEventListener('input', () => { try { sessionStorage.setItem(KEY, JSON.stringify(answers())); } catch { /* as above */ } });
// a service that was chosen by mistake can be taken back by pressing it again
form.querySelectorAll<HTMLInputElement>('[name="service"]').forEach((r) => { let was = false; const label = r.closest('label')!; label.addEventListener('pointerdown', () => { was = r.checked; }); r.addEventListener('click', () => { if (was) { r.checked = false; was = false; form.dispatchEvent(new Event('input')); } }); });

/* Notes appear once a field has been left or the form is sent, and go away as soon as it is right. */
function fault(f: HTMLInputElement | HTMLTextAreaElement) {
  const v = f.value.trim(); if (!v) return ({ name: 'Please enter your name.', email: 'Please enter your email.', phone: 'Please enter your phone number.', message: 'Please write your message.' } as Record<string, string>)[f.name];
  if (f.name === 'email' && (!f.validity.valid || !/\.[^.\s@]{2,}$/.test(v))) return 'Please check this email address.';
  if (f.name === 'phone' && (!/^[+()\d\s./-]+$/.test(v) || (v.match(/\d/g) ?? []).length < 7)) return 'Please check this phone number.';
  return '';
}
function check(f: HTMLInputElement | HTMLTextAreaElement) { const text = fault(f), note = document.getElementById(`${f.id}-note`)!; if (text) note.textContent = text; f.closest('.ct-field')!.toggleAttribute('data-wrong', !!text); f.setAttribute('aria-invalid', String(!!text)); return !text; }
for (const f of fields) { f.addEventListener('blur', () => { if (f.value.trim()) check(f); }); f.addEventListener('input', () => { if (f.getAttribute('aria-invalid') === 'true') check(f); }); }

const letter = (a: ReturnType<typeof answers>) => `${a.message}\n\n${a.name}\n${a.phone}\n${a.email}${a.service ? `\nService: ${a.service}` : ''}`;
const mail = (a: ReturnType<typeof answers>) => `mailto:${form.dataset.to}?subject=${encodeURIComponent(`Enquiry${a.service ? `: ${a.service}` : ''}`)}&body=${encodeURIComponent(letter(a))}`;
function finish(title: string, text: string) {
  $('.ct-done h2').textContent = title; $('.ct-done p').textContent = text; card.style.minHeight = `${card.offsetHeight}px`; form.hidden = true; done.hidden = false; done.focus({ preventScroll: true });
  const top = card.getBoundingClientRect().top; if (top < 70) scrollTo({ top: scrollY + top - 90, behavior: still.matches ? 'instant' : 'smooth' });
}
form.addEventListener('submit', async (e) => {
  e.preventDefault(); if (button.getAttribute('aria-disabled') === 'true') return; trouble.replaceChildren();
  const wrong = fields.filter((f) => !check(f)); if (wrong.length) { wrong[0].focus(); return; }
  if (form.querySelector<HTMLInputElement>('.ct-trap')!.checked) return; // only a robot ticks a box that nobody can see
  const a = answers();
  if (!form.dataset.key) { location.href = mail(a); finish('Your email is ready', 'Your email program has opened with your message in it. Please press send there.'); return; }
  form.setAttribute('data-sending', ''); button.setAttribute('aria-disabled', 'true'); const stop = new AbortController(), late = setTimeout(() => stop.abort(), 20000);
  try {
    const answer = await fetch(form.action, { method: 'POST', signal: stop.signal, headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ access_key: form.dataset.key, from_name: 'GIBS website', subject: `Enquiry from ${a.name}${a.service ? `: ${a.service}` : ''}`, replyto: a.email, ...a, service: a.service || 'Not chosen' }) });
    const said = await answer.json().catch(() => ({})); if (!answer.ok || !said.success) throw new Error(said.message);
    try { sessionStorage.removeItem(KEY); } catch { /* as above */ }
    form.reset(); finish(`Thank you, ${a.name.split(/\s+/)[0]}`, `Your message has been sent. We will reply to ${a.email}.`);
  } catch {
    const link = (text: string, href: string) => Object.assign(document.createElement('a'), { href, textContent: text });
    trouble.append('Your message could not be sent, but it is still here. Please try again, or send it ', link('by email', mail(a)), ' or ', link('on WhatsApp', `${form.dataset.chat}?text=${encodeURIComponent(letter(a))}`), '.');
  } finally { clearTimeout(late); form.removeAttribute('data-sending'); button.removeAttribute('aria-disabled'); }
});
$('.ct-again').addEventListener('click', () => { done.hidden = true; form.hidden = false; card.style.minHeight = ''; fields[0].focus(); });

// "Registered Office" at the top goes down to the model of it
$('.ct-ways a[href="#office"]').addEventListener('click', (e) => { e.preventDefault(); const r = $<HTMLElement>('.ct-place').getBoundingClientRect(); scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight / 2 - 20, behavior: still.matches ? 'instant' : 'smooth' }); $<HTMLElement>('.ct-office .btn').focus({ preventScroll: true }); });

/* Model, map or satellite. Google is asked for its map only once someone wants it, and each one stays ready afterwards. */
const live = $<HTMLElement>('.ct-live'), views = [...document.querySelectorAll<HTMLButtonElement>('.ct-views button')];
for (const b of views) b.addEventListener('click', () => {
  const id = b.dataset.view!, src = b.dataset.src!; for (const x of views) x.setAttribute('aria-pressed', String(x === b));
  if (src && !live.querySelector(`[data-for="${id}"]`)) { const f = document.createElement('iframe'); Object.assign(f, { src, title: `Google Maps: our office, ${b.textContent}`, allowFullscreen: true, referrerPolicy: 'no-referrer-when-downgrade' }); f.dataset.for = id; f.addEventListener('load', () => f.setAttribute('data-ready', '')); live.append(f); }
  live.querySelectorAll('iframe').forEach((f) => { f.toggleAttribute('data-on', f.dataset.for === id); f.inert = f.dataset.for !== id; }); live.parentElement!.setAttribute('data-view', id);
});

/* The line along Cotta Road is drawn by the car that drives it, once, as the model comes into view. */
const place = $<HTMLElement>('.ct-place'), route = $<SVGPathElement>('.ct-route'), car = $<SVGImageElement>('.ct-car'), long = route.getTotalLength(), w = Number(car.getAttribute('width')), h = Number(car.getAttribute('height'));
function drive(t: number) { const p = route.getPointAtLength(long * t); car.setAttribute('transform', `translate(${(p.x - w / 2).toFixed(1)} ${(p.y - h * 0.62).toFixed(1)})`); route.style.strokeDashoffset = String(1 - t); }
const arrive = () => place.setAttribute('data-here', '');
drive(still.matches ? 1 : 0); if (still.matches) arrive(); else new IntersectionObserver((all, watch) => {
  if (!all.some((x) => x.isIntersecting)) return; watch.disconnect(); let from = 0;
  const go = (now: number) => { from ||= now; const t = Math.min((now - from) / 3400, 1); drive(1 - (1 - t) ** 2.4); if (t > 0.72) arrive(); if (t < 1) requestAnimationFrame(go); }; requestAnimationFrame(go);
}, { threshold: 0.45 }).observe(place);
