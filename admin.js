const PAGES = ['index', 'about', 'services', 'portfolio', 'gallery', 'awards', 'contact'];
const THEMES = { 'Charcoal Orange': '', 'Midnight Blue': '--bg:#0b1426;--orange:#4da3ff;--blue:#7c6cff;--panel:#122039;--field:#08101f;--card:rgba(24,40,70,.72)', 'Slate Purple': '--bg:#1a1b26;--orange:#b58cff;--blue:#5ec8ff;--panel:#232433;--field:#13141d;--card:rgba(45,46,66,.72)', 'Emerald Dark': '--bg:#0c1714;--orange:#2fd695;--blue:#2fb8c9;--panel:#13231e;--field:#08100e;--card:rgba(25,48,40,.72)' };
const $ = s => document.querySelector(s);
const say = t => { $('#msg').textContent = t; };
const docs = {}, files = {}, original = {}, uploads = {};
let dir = null, ready = false;
let data, gh = JSON.parse(sessionStorage.getItem('gh') || 'null');

const hash = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
const b64 = text => { let s = ''; new TextEncoder().encode(text).forEach(b => s += String.fromCharCode(b)); return btoa(s); };
const unb64 = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g, '')), c => c.charCodeAt(0)));

async function api(path, options = {}) {
  const url = `https://api.github.com/repos/${gh.repo}/contents/${path}` + (options.method ? '' : `?ref=${gh.branch}`);
  return fetch(url, { ...options, cache: 'no-store', headers: { Authorization: `Bearer ${gh.token}`, Accept: 'application/vnd.github+json' } });
}
async function fileHandle(path, create) {
  const parts = path.split('/');
  let folder = dir;
  for (const part of parts.slice(0, -1)) folder = await folder.getDirectoryHandle(part, { create });
  return folder.getFileHandle(parts.at(-1), { create });
}
async function read(path) {
  if (dir) return (await (await fileHandle(path)).getFile()).text();
  const r = gh ? await api(path) : await fetch('./' + path, { cache: 'no-store' });
  if (!r.ok) throw new Error(`Could not read ${path} (${r.status})`);
  return gh ? unb64((await r.json()).content) : r.text();
}
async function put(path, content) {
  if (dir) {
    const out = await (await fileHandle(path, true)).createWritable();
    await out.write(Uint8Array.from(atob(content), c => c.charCodeAt(0)));
    return out.close();
  }
  const old = await api(path);
  if (!old.ok && old.status !== 404) throw new Error(`GitHub refused access (${old.status})`);
  const sha = old.ok ? (await old.json()).sha : undefined;
  const r = await api(path, { method: 'PUT', body: JSON.stringify({ message: `Admin: update ${path}`, content, sha, branch: gh.branch }) });
  if (!r.ok) throw new Error(`Could not save ${path} (${r.status})`);
}

const html = d => '<!doctype html>\n' + d.documentElement.outerHTML;
const dataText = () => `const PROJECTS = ${JSON.stringify(data.PROJECTS, null, 1)};\nconst GALLERY = ${JSON.stringify(data.GALLERY, null, 1)};\n`;
const current = () => ({ ...Object.fromEntries(PAGES.map(p => [p + '.html', html(docs[p])])), 'data.js': dataText(), ...files });

async function load() {
  ready = false;
  Object.keys(uploads).forEach(k => delete uploads[k]);
  say('Loading your website…');
  for (const p of PAGES) docs[p] = new DOMParser().parseFromString(await read(p + '.html'), 'text/html');
  data = new Function((await read('data.js')) + ';return { PROJECTS, GALLERY };')();
  for (const f of ['theme.css', 'contact.js', 'auth.json']) files[f] = await read(f);
  Object.assign(original, current());
  ready = true;
  say(gh || dir ? 'Connected. Edit any section, then press Save and publish.' : 'Preview only. Connect below before you can save.');
  show(gh || dir ? 'Home' : 'Connection');
}

function el(tag, props = {}, parent) {
  const e = Object.assign(document.createElement(tag), props);
  if (parent) parent.append(e);
  return e;
}
function field(parent, label, value, change, type) {
  const l = el('label', { textContent: label }, parent);
  const i = el(type || (value.length > 60 ? 'textarea' : 'input'), { value }, l);
  i.addEventListener('input', () => change(i.value));
  return i;
}
const button = (parent, text, click) => el('button', { type: 'button', className: 'btn ghost small', textContent: text, onclick: click }, parent);

// Choose a file; it is uploaded when you press Save
function upload(parent, label, path, done, accept = 'image/*') {
  const box = el('label', { textContent: label }, parent);
  if (path && accept === 'image/*') el('img', { className: 'thumb', alt: '', src: uploads[path]?.url || path }, box);
  el('input', { type: 'file', accept, onchange: e => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 20e6) return say('Choose a file under 20 MB.');
    const reader = new FileReader();
    reader.onload = () => {
      const name = accept === '.pdf' ? 'assets/resume.pdf' : `assets/uploads/${Date.now()}-${file.name.replace(/[^\w.]+/g, '-')}`;
      uploads['./' + name] = { url: reader.result, content: reader.result.split(',')[1] };
      done('./' + name);
      say('File ready. Press Save and publish.');
    };
    reader.readAsDataURL(file);
  } }, box);
}

function texts(root) {
  const walker = root.ownerDocument.createTreeWalker(root, 4);
  const list = [];
  let n;
  while ((n = walker.nextNode())) if (n.nodeValue.trim() && !n.parentElement.closest('svg,[aria-hidden],script')) list.push(n);
  return list;
}
function textField(parent, node) {
  const e = node.parentElement;
  const label = e.matches('h1,h2,h3') ? 'Heading' : e.matches('strong') ? 'Price / highlight' : e.matches('.point') ? 'Proof point' : e.matches('a,button') ? 'Button or link' : 'Text';
  field(parent, label, node.nodeValue, v => {
    node.nodeValue = v;
    if (e.dataset.count) { e.dataset.count = parseFloat(v) || 0; e.dataset.suffix = v.replace(/^[\d.]+/, ''); }
  });
}

function page(panel, name) {
  const doc = docs[name];
  const cards = ['services', 'awards'].includes(name) ? doc.querySelector('main .grid') : null;
  if (cards) {
    [...cards.children].forEach((card, i) => {
      const box = el('div', { className: 'card' }, panel);
      el('h3', { textContent: `Item ${i + 1}` }, box);
      texts(card).forEach(n => textField(box, n));
      button(box, 'Remove', () => {
        if (cards.children.length === 1) return say('Keep at least one item, then edit it.');
        card.remove(); show(active);
      });
    });
    button(panel, name === 'services' ? 'Add service' : 'Add award', () => {
      const copy = cards.lastElementChild.cloneNode(true);
      copy.querySelectorAll('h2,.offer > p:not(.links),dd').forEach(e => { e.textContent = 'Edit this text'; });
      cards.append(copy); show(active);
    });
    el('h2', { textContent: 'Page text' }, panel);
  }
  const box = el('div', { className: 'card' }, panel);
  texts(doc.querySelector('main')).filter(n => !cards?.contains(n)).forEach(n => textField(box, n));
  doc.querySelectorAll('main img').forEach(img => upload(box, img.alt || 'Image', img.getAttribute('src'), path => {
    const all = img.closest('.portrait') ? PAGES.flatMap(p => [...docs[p].querySelectorAll('.portrait img')]) : [img];
    all.forEach(x => x.setAttribute('src', path)); show(active);
  }));
}

function items(panel, list, blank, noun) {
  list.forEach((item, i) => {
    const box = el('div', { className: 'card' }, panel);
    el('h3', { textContent: item.title }, box);
    Object.keys(blank).forEach(key => {
      if (key === 'image') upload(box, 'Image', item.image.includes('/') ? item.image : `./assets/images/${item.image}.jpg`, p => { item.image = p; show(active); });
      else if (key === 'links') Object.keys(item.links).forEach(k => field(box, k + ' link', item.links[k], v => { item.links[k] = v; }, 'input'));
      else if (key === 'cat') field(box, 'Category (network, cloud, hardware, video or photo)', item.cat, v => { item.cat = v; });
      else field(box, key, item[key] || '', v => { item[key] = v; });
    });
    if ('video' in blank) upload(box, 'Upload video (MP4)', item.video, p => { item.video = p; show(active); }, 'video/mp4');
    button(box, 'Remove', () => { list.splice(i, 1); show(active); });
  });
  button(panel, 'Add ' + noun, () => { list.push(structuredClone(blank)); show(active); });
}

function details(panel) {
  const box = el('div', { className: 'card' }, panel);
  const c = docs.contact;
  const now = {
    email: c.querySelector('a[href^="mailto:"]').getAttribute('href').slice(7),
    phone: c.querySelector('a[href^="https://wa.me/"]').getAttribute('href').split('/').pop(),
    linkedin: c.querySelector('[aria-label="LinkedIn"]').getAttribute('href'),
    github: c.querySelector('[aria-label="GitHub"]').getAttribute('href'),
    form: c.querySelector('form').getAttribute('action')
  };
  const next = { ...now };
  [['email', 'Contact email'], ['phone', 'WhatsApp and phone (country code, digits only)'], ['linkedin', 'LinkedIn link'], ['github', 'GitHub link'], ['form', 'Contact form address (Formspree)']].forEach(([k, l]) => field(box, l, now[k], v => { next[k] = v.trim(); }, 'input'));
  button(box, 'Apply details', () => {
    next.phone = next.phone.replace(/\D/g, '');
    if (!next.email.includes('@') || !next.phone || !next.linkedin || !next.github) return say('Please fill in every field correctly.');
    PAGES.forEach(p => {
      const d = docs[p], set = (q, url) => d.querySelectorAll(q).forEach(a => a.setAttribute('href', url));
      set('a[href^="mailto:"]', 'mailto:' + next.email);
      set('a[href^="tel:"]', 'tel:+' + next.phone);
      set('a[href^="https://wa.me/"]', 'https://wa.me/' + next.phone);
      set(`a[href="${now.linkedin}"]`, next.linkedin);
      set('[aria-label="GitHub"]', next.github);
      d.querySelectorAll('.channels a[href^="mailto:"]').forEach(a => { a.textContent = next.email; });
      d.querySelectorAll('.channels a[href^="tel:"]').forEach(a => { a.textContent = '+' + next.phone; });
    });
    c.querySelector('form').setAttribute('action', next.form);
    files['contact.js'] = files['contact.js'].replace(now.email, next.email);
    show(active); say('Details applied. Press Save and publish.');
  });
  upload(box, 'Upload resume (PDF)', '', () => {}, '.pdf');
}

const sections = {
  ...Object.fromEntries([['Home', 'index'], ['About', 'about'], ['Services and prices', 'services'], ['Portfolio page', 'portfolio'], ['Gallery page', 'gallery'], ['Awards', 'awards'], ['Contact page', 'contact']].map(([label, name]) => [label, p => page(p, name)])),
  'Projects': p => items(p, data.PROJECTS, { title: 'New project', image: './assets/images/placeholder.jpg', line: '', what: '', why: '', objective: '', tools: '', did: '', skills: '', outcome: '', relevance: '', evidence: '', links: { 'GitHub repository': '', 'Screenshots': '', 'Write-up': '', 'Demo': '', 'Technical documentation': '' } }, 'project'),
  'Gallery items': p => items(p, data.GALLERY, { cat: 'photo', title: 'New item', line: '', image: './assets/images/placeholder.jpg', video: '' }, 'gallery item'),
  'Contact details and resume': details,
  'Theme and logo': p => {
    Object.entries(THEMES).forEach(([name, vars]) => button(p, name, () => {
      files['theme.css'] = `/* ${name} */\n:root{${vars}}\n`;
      document.documentElement.style.cssText = vars;
      say(`${name} selected. Press Save and publish.`);
    }));
    upload(p, 'Site logo', docs.index.querySelector('.brand img').getAttribute('src'), path => {
      PAGES.forEach(n => { docs[n].querySelector('.brand img').setAttribute('src', path); docs[n].querySelector('link[rel=icon]').setAttribute('href', path); });
      show(active);
    });
  },
  'Password': p => {
    const box = el('div', { className: 'card' }, p);
    let user = '', pass = '';
    field(box, 'New username', '', v => { user = v.trim(); }, 'input');
    field(box, 'New password (12 or more characters)', '', v => { pass = v; }, 'input').type = 'password';
    button(box, 'Set new login', async () => {
      if (!user || pass.length < 12) return say('Enter a username and a password of at least 12 characters.');
      files['auth.json'] = JSON.stringify({ hash: await hash(`${user}:${pass}`) });
      say('New login ready. Press Save and publish.');
    });
  },
  'Connection': p => {
    const local = el('div', { className: 'card' }, p);
    el('h3', { textContent: 'Edit the files on this computer (no token needed)' }, local);
    el('p', { textContent: 'Works in Chrome or Edge on a computer. Choose the unzipped folder that contains index.html. Saving changes those files; upload them to GitHub to update the live site.' }, local);
    button(local, 'Choose website folder', async () => {
      if (!window.showDirectoryPicker) return say('This browser can’t edit folders. Use Chrome or Edge on a computer, or connect GitHub.');
      const before = [dir, gh];
      try {
        dir = await window.showDirectoryPicker({ mode: 'readwrite' });
        gh = null;
        await load();
      } catch (e) {
        [dir, gh] = before;
        say(e.name === 'NotFoundError' ? 'Website files not found. Choose the folder that contains index.html.' : 'The folder wasn’t opened. ' + e.message);
      }
    });
    el('h3', { textContent: 'Or publish straight to your live site' }, p);
    const box = el('div', { className: 'card' }, p);
    const owner = location.hostname.split('.')[0];
    const next = gh ? { ...gh } : { repo: location.hostname.endsWith('github.io') ? `${owner}/${location.pathname.split('/').length > 2 ? location.pathname.split('/')[1] : location.hostname}` : '', branch: 'main', token: '' };
    field(box, 'Repository (username/repository)', next.repo, v => { next.repo = v.trim(); }, 'input');
    field(box, 'Branch', next.branch, v => { next.branch = v.trim(); }, 'input');
    field(box, 'Access token', next.token, v => { next.token = v.trim(); }, 'input').type = 'password';
    button(box, 'Connect', async () => {
      const before = dir;
      gh = next; dir = null;
      try { await load(); sessionStorage.setItem('gh', JSON.stringify(gh)); }
      catch (e) { gh = null; dir = before; say(e.message + '. Check the repository name, branch and token, and that index.html is at the top of the repository.'); }
    });
  }
};

let active;
function show(name) {
  if (!ready) name = 'Connection';
  active = name;
  $('#where').textContent = dir ? `Editing the folder “${dir.name}” on this computer.` : gh ? `Publishing to ${gh.repo}.` : 'Not connected: changes can’t be saved yet.';
  $('#menu').replaceChildren();
  Object.keys(sections).forEach(n => button($('#menu'), n, () => show(n)).setAttribute('aria-current', n === name));
  $('#panel').replaceChildren();
  el('h2', { textContent: name }, $('#panel'));
  sections[name]($('#panel'));
}

$('#login').addEventListener('submit', async e => {
  e.preventDefault();
  let saved;
  try { saved = JSON.parse(await read('auth.json').catch(() => { gh = null; sessionStorage.removeItem('gh'); return read('auth.json'); })).hash; }
  catch { if (location.protocol !== 'file:') return say('Could not check the login. Reload and try again.'); saved = await hash('admin:Admin@123'); }
  if (await hash(`${$('#user').value}:${$('#pass').value}`) !== saved) return say('Wrong username or password.');
  $('#login').hidden = true; $('#app').hidden = false;
  try { await load(); } catch { gh = null; show('Connection'); say('Choose your website folder or connect GitHub to start editing.'); }
});

$('#save').addEventListener('click', async () => {
  if (!(gh || dir) || !ready) { show('Connection'); return say('Choose your website folder or connect GitHub first. Nothing has been saved.'); }
  const ul = docs.index.querySelectorAll('.marquee ul');
  if (ul[1]) ul[1].innerHTML = ul[0].innerHTML;
  docs.awards.querySelectorAll('.award').forEach(a => a.classList.toggle('pending', /progress/i.test(a.querySelector('.status').textContent)));
  $('#save').disabled = true;
  try {
    for (const [path, f] of Object.entries(uploads)) { say('Uploading ' + path); await put(path.slice(2), f.content); delete uploads[path]; }
    for (const [path, text] of Object.entries(current())) {
      if (text === original[path]) continue;
      say('Saving ' + path);
      await put(path, b64(text));
      original[path] = text;
    }
    say(dir ? 'Saved to your folder. Upload the changed files to GitHub to update the live site.' : 'Saved. Your live site usually updates within a few minutes.');
  } catch (e) { say(e.message + '. Press Save again to retry.'); }
  $('#save').disabled = false;
});
