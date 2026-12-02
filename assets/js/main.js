// Avatar photo fallback (shows a placeholder until a real photo is added)
const avatarImg = document.getElementById('avatarImg');
avatarImg.addEventListener('error', () => {
  avatarImg.onerror = null;
  avatarImg.src = 'assets/img/avatar-placeholder.svg';
});

// Sticky header background on scroll
const header = document.getElementById('header');
window.addEventListener('scroll', () => {
  header.classList.toggle('scrolled', window.scrollY > 10);
});

// Mobile nav toggle
const navToggle = document.getElementById('navToggle');
const nav = document.getElementById('nav');
navToggle.addEventListener('click', () => {
  const isOpen = nav.classList.toggle('open');
  navToggle.setAttribute('aria-expanded', String(isOpen));
});
nav.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    nav.classList.remove('open');
    navToggle.setAttribute('aria-expanded', 'false');
  });
});

// Reveal-on-scroll
const revealEls = document.querySelectorAll('.reveal');
const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.15 }
);
revealEls.forEach((el) => observer.observe(el));

// Footer year
document.getElementById('year').textContent = new Date().getFullYear();

// Contact form — submits to contact.php, which emails info@faizanjavaid.com
const contactForm = document.getElementById('contactForm');
const formNote = document.getElementById('formNote');
const submitBtn = contactForm.querySelector('button[type="submit"]');
contactForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const originalLabel = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = 'Sending...';
  formNote.textContent = '';
  try {
    const res = await fetch(contactForm.action, {
      method: 'POST',
      body: new FormData(contactForm),
      headers: { Accept: 'application/json' },
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      contactForm.reset();
      formNote.textContent = data.message || 'Thanks! Your message has been sent.';
    } else {
      formNote.textContent = data.message || 'Sorry, something went wrong. Please try again.';
    }
  } catch (err) {
    formNote.textContent = 'Network error. Please try again or email info@faizanjavaid.com.';
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalLabel;
  }
});
