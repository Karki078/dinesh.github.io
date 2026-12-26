const email = 'dineshkarki531@gmail.com';
const note = document.getElementById('copied');
document.getElementById('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(email);
    note.textContent = 'Email address copied.';
  } catch {
    note.textContent = `Copy this address: ${email}`;
  }
});

// Until assets/resume.pdf is added, explain instead of showing a broken link
const resume = document.getElementById('resume');
fetch(resume.href, { method: 'HEAD' }).then(response => {
  if (response.ok) return;
  resume.addEventListener('click', event => {
    event.preventDefault();
    note.textContent = 'The resume isn’t uploaded yet. Please ask me for it by email.';
    note.scrollIntoView({ block: 'center' });
  });
}).catch(() => {});
