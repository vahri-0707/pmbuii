import { icon, markRequired } from './controls.js';

export function wireFileDrop(zone, onFile) {
  zone.addEventListener('dragover', event => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    zone.setAttribute('data-over', '');
  });
  zone.addEventListener('dragleave', event => {
    if (!zone.contains(event.relatedTarget)) zone.removeAttribute('data-over');
  });
  zone.addEventListener('drop', event => {
    event.preventDefault();
    zone.removeAttribute('data-over');
    const file = event.dataTransfer.files[0];
    if (file) onFile(file);
  });
}

export function createFileUpload({ id, title, accept, formats, required, onFile }) {
  const zone = document.createElement('section');
  zone.className = 'upload-zone';
  zone.dataset.slot = 'empty';
  zone.setAttribute('aria-labelledby', id + '-title');
  zone.innerHTML = `
    <div class="upload-header" data-slot="empty-header">
      <div class="upload-media" data-slot="empty-icon"></div>
      <h3 id="${id}-title" data-slot="empty-title"></h3>
      <p class="upload-file-name" id="${id}-file" role="status" hidden></p>
      <p id="${id}-hint" data-slot="empty-description"><span class="upload-drag-hint">Seret berkas ke sini atau pilih dari perangkat.</span></p>
    </div>
    <div class="upload-actions" data-slot="empty-content">
      <button type="button" data-slot="button" data-variant="outline"></button>
      <input type="file" hidden>
    </div>
    <p class="field-error" id="${id}-error" role="alert" hidden></p>`;
  const heading = zone.querySelector('h3');
  heading.textContent = title;
  if (required) markRequired(heading);
  const description = zone.querySelector('[data-slot="empty-description"]');
  description.append(formats);
  const media = zone.querySelector('.upload-media');
  const filename = zone.querySelector('.upload-file-name');
  const actions = zone.querySelector('.upload-actions');
  const input = zone.querySelector('input');
  input.accept = accept;
  const choose = actions.querySelector('button');
  choose.setAttribute('aria-describedby', [description.id, filename.id, id + '-error'].join(' '));
  choose.addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    const file = input.files[0];
    input.value = '';
    if (file) onFile(file);
  });
  wireFileDrop(zone, onFile);
  const error = zone.querySelector('[role="alert"]');

  function setSelection(file, preview) {
    filename.hidden = !file;
    filename.textContent = file ?? '';
    media.replaceChildren(preview ?? icon(file ? 'note' : 'upload'));
    const glyph = icon('upload');
    glyph.dataset.icon = 'inline-start';
    const action = file ? 'Ganti berkas' : 'Pilih berkas';
    choose.replaceChildren(glyph, action);
    choose.setAttribute('aria-label', action + ': ' + title);
  }

  function setError(message) {
    error.textContent = message;
    error.hidden = !message;
    zone.toggleAttribute('data-invalid', Boolean(message));
  }

  setSelection();
  return { zone, choose, actions, setSelection, setError };
}
