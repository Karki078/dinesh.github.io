const $ = s => document.querySelector(s);
const labels = { what: 'What was the project?', why: 'Why did I do it?', objective: 'What was the objective?', tools: 'What tools and technologies did I use?', did: 'What did I actually do?', skills: 'What skills did I develop?', outcome: 'What was the outcome?', relevance: 'What is the real-world relevance?', evidence: 'Evidence' };
const img = p => p.image.includes('/') ? p.image : `./assets/images/${p.image}.jpg`;

$('#cards').innerHTML = PROJECTS.map((p, i) => `<div class="reveal" style="--d:${i * .12}s"><button class="pcard" data-i="${i}" aria-haspopup="dialog"><img src="${img(p)}" alt=""><strong>${p.title}</strong><span>${p.line}</span></button></div>`).join('');

const box = $('dialog');
$('#cards').addEventListener('click', e => {
  const card = e.target.closest('.pcard');
  if (!card) return;
  const p = PROJECTS[card.dataset.i];
  $('#detail').innerHTML = `<img src="${img(p)}" alt="Placeholder image for ${p.title}"><h2>${p.title}</h2><p class="note">Sample content</p>`
    + Object.entries(labels).map(([key, label]) => `<h3>${label}</h3><p>${p[key]}</p>`).join('')
    + '<div class="links">' + Object.entries(p.links).map(([name, url]) => url ? `<a class="btn ghost" href="${url}" target="_blank" rel="noopener">${name}</a>` : `<span>${name}: not added yet</span>`).join('') + '</div>';
  box.showModal();
  box.scrollTop = 0;
});
box.addEventListener('click', e => { if (e.target === box || e.target.closest('.close')) box.close(); });

const tabs = document.querySelectorAll('.tabs button');
tabs.forEach(tab => tab.addEventListener('click', () => {
  tabs.forEach(t => {
    t.setAttribute('aria-pressed', t === tab);
    document.getElementById(t.dataset.panel).hidden = t !== tab;
  });
}));
