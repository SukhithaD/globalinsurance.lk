// Menu
const menuButton = document.querySelector('.menu-button');
const menu = document.getElementById('menu');
function setMenu(open) {
  menuButton.setAttribute('aria-expanded', open);
  document.documentElement.classList.toggle('menu-open', open);
}
menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') { setMenu(false); menuButton.focus(); }
});
document.addEventListener('click', (e) => { if (!e.target.closest('.header')) setMenu(false); });

document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

// Google Maps loads only when asked for
document.querySelectorAll('[data-map]').forEach((button) => button.addEventListener('click', () => {
  const frame = document.createElement('iframe');
  frame.src = button.dataset.map;
  frame.title = 'Map showing our office on Cotta Road, Colombo 08';
  frame.referrerPolicy = 'no-referrer-when-downgrade';
  frame.allowFullscreen = true;
  button.parentElement.replaceChildren(frame);
  frame.focus();
}));

// Enquiry form
const form = document.querySelector('.enquiry');
if (form) {
  const status = form.querySelector('.form-status'), submit = form.querySelector('[type=submit]');
  const wanted = new URLSearchParams(location.search).get('product');
  if ([...form.product.options].some((o) => o.value === wanted)) form.product.value = wanted;
  const fields = [form.elements.name, form.elements.email, form.elements.message];
  const messages = { name: 'Enter your name.', email: 'Enter an email address, such as name@example.com.', message: 'Write a short message.' };

  form.noValidate = true;
  const check = (field) => {
    const bad = !field.checkValidity() || !field.value.trim(), error = document.getElementById(field.id + '-error');
    field.setAttribute('aria-invalid', bad);
    if (bad) field.setAttribute('aria-describedby', error.id); else field.removeAttribute('aria-describedby');
    error.hidden = !bad;
    error.textContent = bad ? messages[field.id] : '';
    return !bad;
  };
  fields.forEach((f) => f.addEventListener('input', () => { if (f.getAttribute('aria-invalid') === 'true') check(f); }));

  const say = (text, kind) => { status.className = 'form-status ' + kind; status.textContent = text; };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bad = fields.filter((f) => !check(f));
    if (bad.length) return bad[0].focus();
    if (form.website.value) return; // filled in only by bots
    const about = form.product.selectedOptions[0].text;
    const data = { about, name: form.elements.name.value.trim(), email: form.email.value.trim(), phone: form.phone.value.trim(), message: form.message.value.trim() };

    if (!form.hasAttribute('data-endpoint')) {
      const body = `${data.message}\n\nName: ${data.name}\nEmail: ${data.email}${data.phone ? `\nPhone: ${data.phone}` : ''}\nAbout: ${about}`;
      say(`Your email app should now be open with the message ready. Press send there. If nothing opened, write to ${form.dataset.email}.`, 'info');
      location.href = `mailto:${form.dataset.email}?subject=${encodeURIComponent('Website enquiry: ' + about)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`;
      return;
    }
    submit.disabled = true; say('Sending…', 'info');
    try {
      const res = await fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
      if (!res.ok) throw new Error(res.status);
      form.reset(); say('Your enquiry has been sent. We will reply by email or phone.', 'good');
    } catch {
      say(`Your enquiry was not sent. Your text is still here. Please try again, or write to ${form.dataset.email}.`, 'bad');
    }
    submit.disabled = false;
  });
}
