import { openEntry } from './vault.mjs';
const form = document.querySelector('form');
const input = document.querySelector('#password');
const button = document.querySelector('button');
const status = document.querySelector('#status');
let busy = false;
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  // Reserve the tab during the user's gesture, before asynchronous decryption.
  const projectTab = window.open('about:blank', '_blank');
  if (projectTab) projectTab.opener = null;
  busy = true; button.disabled = true; input.readOnly = true;
  status.textContent = 'Unlocking…';
  try {
    const response = await fetch(new URL('./entry.vault.json', import.meta.url), { cache: 'no-store', signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw Error('Could not load the entry. Please try again.');
    const target = await openEntry(await response.text(), input.value);
    input.value = '';
    const url = new URL(target.path, location.href);
    if (projectTab && !projectTab.closed) {
      projectTab.location.replace(url.href);
      status.textContent = '';
    } else {
      const link = document.createElement('a');
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Open project ↗';
      status.replaceChildren(link);
    }
  } catch (error) {
    if (projectTab && !projectTab.closed) projectTab.close();
    input.value = '';
    status.textContent = error.name === 'TimeoutError' ? 'Request timed out. Please try again.' : error.message;
  } finally {
    busy = false; button.disabled = false; input.readOnly = false; input.focus();
  }
});
