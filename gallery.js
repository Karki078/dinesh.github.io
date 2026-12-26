const $ = s => document.querySelector(s);
const names = { network: 'Networking & Firewalls', cloud: 'Cloud & M365 Admin', hardware: 'Hardware & Deployment', video: 'Video Walkthrough', photo: 'Photo' };
const grid = $('#grid');
const box = $('dialog');
const src = g => g.image.includes('/') ? g.image : `./assets/images/${g.image}.jpg`;

grid.innerHTML = GALLERY.map((g, i) => `<div class="reveal" data-cat="${g.cat}" style="--d:${(i % 3) * .12}s"><button class="pcard" data-i="${i}" aria-haspopup="dialog"><span class="thumb"><img src="${src(g)}" alt="" loading="lazy">${g.cat === 'video' ? '<span class="play" aria-hidden="true">▶</span><span class="badge">Video</span>' : ''}</span><span class="tag">${names[g.cat]}</span><strong>${g.title}</strong><span>${g.line}</span></button></div>`).join('');

grid.addEventListener('click', e => {
  const card = e.target.closest('.pcard');
  if (!card) return;
  const g = GALLERY[card.dataset.i];
  let media = `<img src="${src(g)}" alt="${g.title}">`;
  if (g.cat === 'video') {
    if (!g.video) media += '<p class="note">The video for this walkthrough hasn’t been added yet.</p>';
    else if (g.video.endsWith('.mp4')) media = `<video src="${g.video}" controls autoplay playsinline></video>`;
    else media = `<iframe src="${g.video}" title="${g.title}" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
  }
  $('#detail').innerHTML = `${media}<h2>${g.title}</h2><p>${g.line}</p>`;
  box.showModal();
});
box.addEventListener('click', e => { if (e.target === box || e.target.closest('.close')) box.close(); });
box.addEventListener('close', () => { $('#detail').innerHTML = ''; });

const filters = document.querySelectorAll('.tabs button');
filters.forEach(button => button.addEventListener('click', () => {
  const cat = button.dataset.filter;
  filters.forEach(b => b.setAttribute('aria-pressed', b === button));
  grid.querySelectorAll('[data-cat]').forEach(el => { el.hidden = cat !== 'all' && el.dataset.cat !== cat; });
  grid.style.animation = 'none';
  void grid.offsetWidth;
  grid.style.animation = '';
}));
