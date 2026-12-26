const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Fade and slide elements in as they enter the screen
const observer = new IntersectionObserver(entries => {
  entries.forEach(({ target, isIntersecting }) => {
    if (!isIntersecting) return;
    target.classList.add('show');
    const number = target.querySelector('[data-count]');
    if (number && !reduce) countUp(number);
    observer.unobserve(target);
  });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

function countUp(el) {
  const end = Number(el.dataset.count);
  const decimals = (el.dataset.count.split('.')[1] || '').length;
  const start = performance.now();
  requestAnimationFrame(function step(now) {
    const progress = Math.min(Math.max((now - start) / 1400, 0), 1);
    el.textContent = (end * progress).toFixed(decimals) + el.dataset.suffix;
    if (progress < 1) requestAnimationFrame(step);
  });
}

document.getElementById('year').textContent = new Date().getFullYear();

// Send the form without leaving the page
const form = document.querySelector('form');
const status = form?.querySelector('.form-status');
form?.addEventListener('submit', async event => {
  event.preventDefault();
  if (form.action.includes('YOUR_FORM_ID')) {
    status.textContent = 'The form isn’t connected yet. Please email or WhatsApp me instead.';
    return;
  }
  status.textContent = 'Sending…';
  try {
    const response = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error();
    form.reset();
    status.textContent = 'Message sent. Thank you!';
  } catch {
    status.textContent = 'The message didn’t send. Please try again.';
  }
});

// Testimonials: slide on click, and automatically unless the visitor is reading
const track = document.querySelector('.track');
const slider = track?.closest('section');
let index = 0;
function slide(step) {
  index = (index + step + track.children.length) % track.children.length;
  track.style.transform = `translateX(-${index * 100}%)`;
}
slider?.querySelectorAll('[data-step]').forEach(button => button.addEventListener('click', () => slide(Number(button.dataset.step))));
if (!reduce && slider) setInterval(() => { if (!slider.matches(':hover, :focus-within')) slide(1); }, 5500);
