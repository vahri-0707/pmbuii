import { icon } from './controls.js';
import { createFileUpload } from './file-upload.js';
import { createDocumentPreview, documentMedia, documentThumbnail } from './document-preview.js';

const maxSize = 5 * 1024 * 1024;
const fields = [
  { key: 'identity', title: 'Kartu identitas', accept: '.pdf,.jpg,.jpeg,.png', formats: 'PDF, JPG, atau PNG', extension: /\.(pdf|jpe?g|png)$/i },
  { key: 'photo', title: 'Foto diri', accept: '.jpg,.jpeg,.png', formats: 'JPG atau PNG', extension: /\.(jpe?g|png)$/i }
];

export function supportingDocumentDetails(record) {
  return fields.map(({ key, title }) => [title, record.supportingFiles?.[key], key]).filter(([, file]) => file);
}

function supportingFields(stage, record, { readOnly, previewFor, storePreview, removePreview }) {
  const grid = document.createElement('div');
  grid.className = 'supporting-fields';
  grid.dataset.slot = 'field-group';
  const open = createDocumentPreview(stage);
  for (const { key, title, accept, formats, extension } of fields) {
    const filename = record.supportingFiles?.[key];
    if (readOnly && !filename) continue;
    function thumbnail(file) {
      const upload = previewFor(key);
      return upload ? documentThumbnail({ name: title, file, media: documentMedia(title, { upload }), open }) : null;
    }
    if (readOnly) {
      const field = document.createElement('div');
      field.className = 'supporting-file';
      field.innerHTML = `
        <p data-slot="field-label"></p>
        <div class="supporting-surface">
          <div class="supporting-media"></div>
          <p class="supporting-filename"></p>
        </div>`;
      field.querySelector('[data-slot="field-label"]').textContent = title;
      const preview = thumbnail(filename);
      field.querySelector('.supporting-media').append(preview ?? icon('note'));
      const name = field.querySelector('.supporting-filename');
      name.textContent = filename;
      if (!preview) {
        const unavailable = document.createElement('span');
        unavailable.className = 'supporting-unavailable';
        unavailable.textContent = record.supportingFileIds?.[key]
          ? 'Pratinjau berkas tidak dapat dimuat.'
          : 'Pratinjau berkas lama tidak tersimpan.';
        name.append(unavailable);
      }
      grid.append(field);
      continue;
    }

    let saving = false;
    const uploader = createFileUpload({
      id: 'supporting-' + key, title: 'Unggah ' + title.toLowerCase(), accept,
      formats: formats + ' · Maks. 5 MB',
      async onFile(file) {
        if (saving) return;
        const problem = !extension.test(file.name) ? 'Pilih berkas ' + formats + '.'
          : file.size === 0 || file.size > maxSize ? 'Pilih berkas yang berisi data dan maksimal 5 MB.' : '';
        if (problem) {
          uploader.setError(problem);
          return;
        }
        saving = true;
        uploader.choose.disabled = true;
        remove.disabled = true;
        uploader.zone.setAttribute('aria-busy', 'true');
        uploader.setError('');
        try {
          await storePreview(key, file);
          updateFile();
        } catch {
          uploader.setError('Berkas belum tersimpan. Coba pilih kembali.');
        } finally {
          saving = false;
          uploader.choose.disabled = false;
          remove.disabled = false;
          uploader.zone.removeAttribute('aria-busy');
        }
      }
    });
    uploader.zone.classList.add('supporting-upload');
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.dataset.slot = 'button';
    remove.dataset.variant = 'ghost';
    remove.textContent = 'Hapus';
    remove.setAttribute('aria-label', 'Hapus berkas ' + title.toLowerCase());
    remove.addEventListener('click', () => {
      removePreview(key);
      updateFile();
      uploader.choose.focus();
    });
    uploader.actions.append(remove);

    function updateFile() {
      const file = record.supportingFiles?.[key];
      uploader.setError('');
      uploader.setSelection(file, file && thumbnail(file));
      remove.hidden = !file;
    }

    grid.append(uploader.zone);
    updateFile();
  }
  return grid;
}

export function showSupportingDocuments(stage, record, previewFor) {
  const status = stage.querySelector('[data-layer="Registration status"]');
  if (!status || !supportingDocumentDetails(record).length) return;
  const section = document.createElement('section');
  section.className = 'supporting-summary';
  section.setAttribute('aria-labelledby', 'supporting-summary-title');
  const standalone = status.classList.contains('exam-card');
  const heading = document.createElement(standalone ? 'h2' : 'h3');
  heading.id = 'supporting-summary-title';
  heading.textContent = 'Data pendukung';
  section.append(heading);
  section.append(supportingFields(stage, record, { readOnly: true, previewFor }));
  if (standalone) {
    section.dataset.slot = 'card';
    status.after(section);
  } else status.append(section);
}

export function wireSupportingDocuments(stage, record, options) {
  const { readOnly } = options;
  const payment = stage.querySelector('[data-layer="Choose payment"]');
  const personal = stage.querySelector('[data-layer="Personal details"]');
  if ((!readOnly && !payment) || (readOnly && (!personal || !supportingDocumentDetails(record).length))) return;
  const card = document.createElement('section');
  card.className = 'program-choice-card';
  card.dataset.slot = 'card';
  card.setAttribute('aria-labelledby', 'supporting-title');
  card.innerHTML = `
    <header class="card-heading-copy">
      <h2 id="supporting-title" data-slot="card-title">${readOnly ? 'Data pendukung' : '4. Data pendukung'}</h2>
      <p data-slot="field-description">${readOnly ? 'Berkas yang dilampirkan saat membuat tagihan.' : 'Opsional. Berkas yang dipilih terkunci setelah tagihan dibuat.'}</p>
    </header>
  `;
  card.append(supportingFields(stage, record, options));
  if (readOnly) personal.after(card);
  else payment.before(card);
}
