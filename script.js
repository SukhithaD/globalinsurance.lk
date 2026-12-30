// This function runs when the page content has loaded
document.addEventListener('DOMContentLoaded', function() {

  // --- Menu (phone menu and Services dropdown, by mouse, touch or keyboard) ---
  const menuBtn = document.querySelector('.menu-btn');
  const navLinks = document.getElementById('navLinks');
  const dropdown = document.querySelector('.dropdown');
  const dropBtn = document.querySelector('.dropbtn');
  const canHover = window.matchMedia('(hover: hover) and (min-width: 769px)');
  function setMenu(open) {
    navLinks.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', open);
  }
  function setDropdown(open) {
    dropdown.classList.toggle('open', open);
    dropBtn.setAttribute('aria-expanded', open);
  }
  menuBtn.addEventListener('click', () => setMenu(!navLinks.classList.contains('open')));
  dropBtn.addEventListener('click', (e) => {
    // With a mouse, hovering has already opened it, so a click must not close it again
    setDropdown(e.detail > 0 && canHover.matches ? true : !dropdown.classList.contains('open'));
  });
  dropdown.addEventListener('mouseenter', () => { if (canHover.matches) setDropdown(true); });
  dropdown.addEventListener('mouseleave', () => { if (canHover.matches) setDropdown(false); });
  dropdown.addEventListener('focusout', (e) => { if (canHover.matches && !dropdown.contains(e.relatedTarget)) setDropdown(false); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.navbar')) { setMenu(false); setDropdown(false); } });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (dropdown.classList.contains('open')) { setDropdown(false); dropBtn.focus(); }
    else if (navLinks.classList.contains('open')) { setMenu(false); menuBtn.focus(); }
  });

  // --- Code for the Homepage Slider ---
  const hero = document.querySelector('.hero');
  if (hero) {
    const slides = hero.querySelectorAll('.slide');
    const dots = hero.querySelectorAll('.dot');
    const pauseBtn = hero.querySelector('.pause-btn');
    let current = 0;
    let paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let waiting = false; // true while the visitor is pointing at or using the slide
    function showSlide(index) {
      current = index;
      slides.forEach((slide, i) => slide.classList.toggle('active', i === index));
      dots.forEach((dot, i) => {
        dot.classList.toggle('active', i === index);
        if (i === index) dot.setAttribute('aria-current', 'true'); else dot.removeAttribute('aria-current');
      });
    }
    function setPaused(value) {
      paused = value;
      hero.classList.toggle('paused', value);
      pauseBtn.setAttribute('aria-pressed', value);
    }
    dots.forEach((dot, i) => dot.addEventListener('click', () => { showSlide(i); setPaused(true); }));
    pauseBtn.addEventListener('click', () => setPaused(!paused));
    hero.querySelector('.slides').addEventListener('mouseover', (e) => { waiting = !!e.target.closest('.hero-btn'); });
    hero.addEventListener('mouseleave', () => { waiting = false; });
    hero.addEventListener('focusin', () => { waiting = hero.querySelector(':focus-visible') !== null; });
    hero.addEventListener('focusout', () => { waiting = false; });
    setInterval(() => { if (!paused && !waiting && !document.hidden) showSlide((current + 1) % slides.length); }, 6000);
  }

  // --- Code for the Partners Carousel on Homepage ---
  const partners = document.querySelector('.partners-section');
  if (partners) {
    const pauseBtn = partners.querySelector('.pause-btn');
    pauseBtn.addEventListener('click', () => pauseBtn.setAttribute('aria-pressed', partners.classList.toggle('paused')));
  }

  // --- Code for the Service Page Modals ---
  const serviceModal = document.getElementById('service-modal');
  if (serviceModal) {
    // Close modal if clicked outside
    serviceModal.addEventListener('click', function (e) {
      var content = document.getElementById('modal-content-wrapper');
      if (!content.contains(e.target)) {
        closeModal();
      }
    });
  }
  
  // --- Code for Quote Request Modal ---
  const quoteModal = document.getElementById('quote-modal');
  if (quoteModal) {
      // Close the modal if the user clicks outside of the content box
      window.addEventListener('click', function(event) {
        if (event.target == quoteModal) {
          quoteModal.style.display = 'none';
        }
      });
  }


  // --- Code for Scroll Animations (runs on all pages) ---
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('show');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });
  const animatedElements = document.querySelectorAll('.animate-on-scroll');
  animatedElements.forEach((el) => observer.observe(el));

});

// --- Global Functions (can be called from any page) ---

// Toggle accordion card on Services page
function toggleCard(card) {
  document.querySelectorAll('.card.active').forEach(c => {
    if (c !== card) c.classList.remove('active');
  });
  card.classList.toggle('active');
}

// Open and Close functions for the Service Page Modal
function openModal(title, contentHTML) {
  var modal = document.getElementById('service-modal');
  var content = document.getElementById('modal-content-wrapper');
  if (modal) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = contentHTML;
    modal.classList.remove('hidden');
    requestAnimationFrame(() => {
      content.classList.remove('scale-95', 'opacity-0');
      content.classList.add('scale-100', 'opacity-100');
    });
  }
}
function closeModal() {
  var modal = document.getElementById('service-modal');
  var content = document.getElementById('modal-content-wrapper');
  if (modal) {
    content.classList.remove('scale-100', 'opacity-100');
    content.classList.add('scale-95', 'opacity-0');
    setTimeout(() => {
      modal.classList.add('hidden');
    }, 300);
  }
}

// Open and Close functions for the Quote Request Modal
function openQuoteModal() {
  const modal = document.getElementById('quote-modal');
  if(modal) modal.style.display = 'flex';
}
function closeQuoteModal() {
  const modal = document.getElementById('quote-modal');
  if(modal) modal.style.display = 'none';
}