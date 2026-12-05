import { icon, iconButton } from './controls.js';
import { sitePath } from './site-path.js';

const documentTypes = {
  'Identitas diri': { kind: 'identity', route: 'sent-identitas', example: 'identitas' },
  'Ijazah / surat keterangan lulus': { kind: 'graduation', route: 'sent-kelulusan', example: 'kelulusan' },
  Rapor: { kind: 'report', route: 'sent-rapor', example: 'rapor' },
  'Pas foto terbaru': { kind: 'photo', route: 'sent-foto' }
};

export function documentKind(name) {
  return documentTypes[name]?.kind;
}

export function documentName(kind) {
  return Object.keys(documentTypes).find(name => documentTypes[name].kind === kind);
}

export function submittedDocumentRoute(name) {
  return documentTypes[name]?.route;
}

function examplePath(name) {
  const example = documentTypes[name]?.example;
  return example ? sitePath('/assets/contoh-berkas/' + example) : null;
}

export function documentMedia(name, { upload, replaced, replacementSample, sample } = {}) {
  if (upload) return {
    sample: false,
    imageUrl: upload.image ? upload.url : null,
    pdfUrl: upload.image ? null : upload.url
  };
  if (sample && documentKind(name) === 'photo') return {
    sample: true, imageUrl: sitePath('/assets/contoh-berkas/pas-foto.jpg'), pdfUrl: null
  };
  const source = replacementSample
    ? sitePath('/assets/contoh-berkas/kelulusan-revisi')
    : !replaced && examplePath(name);
  return {
    sample: Boolean(source),
    imageUrl: source ? source + '.png' : null,
    pdfUrl: source ? source + '.pdf' : null
  };
}

function showPreview(body, name, { imageUrl, pdfUrl, sample }) {
  if (imageUrl) {
    const image = document.createElement('img');
    image.src = imageUrl;
    image.alt = (sample ? 'Contoh ' : 'Pratinjau ') + name;
    body.replaceChildren(image);
  } else if (pdfUrl) {
    showPdfPreview(body, pdfUrl);
  } else {
    const message = document.createElement('p');
    message.textContent = 'Pratinjau file ini tidak tersedia di sesi ini.';
    body.replaceChildren(message);
  }
}

export async function showPdfPreview(body, url, thumbnail = false) {
  const status = document.createElement(thumbnail ? 'span' : 'p');
  status.textContent = 'Memuat PDF…';
  status.setAttribute('role', 'status');
  body.replaceChildren(status);

  const assets = sitePath('/assets/pdfjs/');
  const isCurrent = () => body.isConnected && status.parentElement === body;
  let task;
  try {
    const pdfjs = await import(assets + 'pdf.js');
    pdfjs.GlobalWorkerOptions.workerSrc = assets + 'pdf.worker.js';
    task = pdfjs.getDocument({
      url,
      cMapUrl: assets + 'cmaps/',
      iccUrl: assets + 'iccs/',
      standardFontDataUrl: assets + 'standard_fonts/',
      wasmUrl: assets + 'wasm/'
    });
    const pdf = await task.promise;
    if (!isCurrent()) return;

    const page = await pdf.getPage(1);
    const size = page.getViewport({ scale: 1 });
    const maxWidth = thumbnail ? 256 : 1200;
    const maxHeight = thumbnail ? 288 : 1600;
    const viewport = page.getViewport({ scale: Math.min(maxWidth / size.width, maxHeight / size.height) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Halaman pertama PDF');
    await page.render({ canvas, viewport }).promise;
    if (!isCurrent()) return;
    body.replaceChildren(canvas);
    if (!thumbnail && pdf.numPages > 1) {
      const pages = document.createElement('p');
      pages.textContent = 'Halaman 1 dari ' + pdf.numPages + ' · Pilih Buka PDF untuk melihat semua halaman.';
      body.append(pages);
    }
  } catch {
    status.textContent = thumbnail
      ? 'Pratinjau tidak tersedia'
      : 'Pratinjau PDF tidak tersedia. Pilih Buka PDF untuk melihat berkas.';
  } finally {
    await task?.destroy();
  }
}

export function documentThumbnail({ name, file, media, open }) {
  const view = document.createElement('button');
  view.type = 'button';
  view.className = 'upload-preview-trigger';
  view.setAttribute('aria-haspopup', 'dialog');
  view.setAttribute('aria-label', 'Perbesar pratinjau ' + name.toLowerCase());
  view.addEventListener('click', () => open({ name, file, ...media }));
  if (media.imageUrl) {
    const image = document.createElement('img');
    image.className = 'upload-photo-preview';
    image.alt = '';
    image.src = media.imageUrl;
    view.append(image);
  } else {
    const thumbnail = document.createElement('span');
    thumbnail.className = 'upload-pdf-preview';
    view.append(thumbnail);
    showPdfPreview(thumbnail, media.pdfUrl, true);
  }
  view.append(icon('eye'));
  return view;
}

export function showReplacementPreview(stage, selection) {
  const placeholder = stage.querySelector('[data-layer="Replacement ready"] > [data-layer="Preview"]');
  if (!placeholder) return;

  const name = documentName('graduation');
  const media = documentMedia(name, selection);
  const panel = document.createElement('section');
  panel.className = 'replacement-preview';
  panel.setAttribute('aria-labelledby', 'replacement-preview-heading');
  panel.innerHTML = `
    <h2 id="replacement-preview-heading">Pratinjau dokumen pengganti</h2>
    <div class="document-preview-body"></div>
    <a class="document-pdf-action" data-slot="button" data-variant="outline" target="_blank" rel="noopener" hidden>Buka PDF</a>
  `;
  if (media.pdfUrl) {
    const link = panel.querySelector('a');
    link.href = media.pdfUrl;
    link.hidden = false;
    if (media.sample) link.textContent = 'Buka PDF contoh';
  }
  showPreview(panel.querySelector('.document-preview-body'), name, media);
  placeholder.replaceWith(panel);
}

export function showSubmittedDocument(stage, [name, file], selection, revisionLink) {
  const content = stage.querySelector('[data-layer="Main content"]');
  const page = document.createElement('section');
  page.className = 'submitted-detail';
  page.innerHTML = `
    <header data-layer="Section heading">
      <p data-slot="overline">Berkas terkirim</p>
      <h1></h1>
      <p class="submitted-detail-file"></p>
    </header>
    <section class="submitted-detail-card" data-slot="card" aria-labelledby="submitted-preview-heading">
      <h2 id="submitted-preview-heading">Pratinjau berkas</h2>
      <div class="document-preview-body"></div>
      <a class="document-pdf-action" data-slot="button" data-variant="outline" target="_blank" rel="noopener" hidden>Buka PDF</a>
    </section>
  `;
  page.querySelector('h1').textContent = name;
  page.querySelector('.submitted-detail-file').textContent = file;
  const media = documentMedia(name, selection);
  const link = page.querySelector('a');
  if (media.pdfUrl) {
    link.hidden = false;
    link.href = media.pdfUrl;
    if (media.sample) link.textContent = 'Buka PDF contoh';
  }
  showPreview(page.querySelector('.document-preview-body'), name, media);
  if (revisionLink) {
    revisionLink.classList.add('web-primary');
    revisionLink.textContent = documentKind(name) === 'report' ? 'Perbaiki rapor' : 'Perbaiki dokumen';
    page.querySelector('.submitted-detail-card').append(revisionLink);
  }
  content.replaceChildren(page);
}

let previewCount = 0;

export function documentConfirmationFiles(files) {
  const list = document.createElement('ul');
  list.className = 'confirmation-file-list';
  let open;
  for (const details of files) {
    const row = document.createElement('li');
    const name = document.createElement('strong');
    name.textContent = details.name;
    const link = document.createElement('button');
    link.type = 'button';
    link.className = 'portal-text-link';
    link.setAttribute('aria-haspopup', 'dialog');
    link.textContent = details.file;
    link.addEventListener('click', () => {
      open ??= createDocumentPreview(list.closest('dialog'));
      open(details);
    });
    row.append(name, link);
    list.append(row);
  }
  return list;
}

export function createDocumentPreview(stage) {
  const dialog = document.createElement('dialog');
  dialog.className = 'document-preview';
  dialog.dataset.slot = 'dialog-content';
  const id = 'document-preview-' + ++previewCount;
  dialog.setAttribute('aria-labelledby', id + '-title');
  dialog.setAttribute('aria-describedby', id + '-filename');
  dialog.innerHTML = `
    <header data-slot="dialog-header">
      <div>
        <h2 id="${id}-title" data-slot="dialog-title"></h2>
        <p id="${id}-filename" data-slot="dialog-description"></p>
      </div>
    </header>
    <div class="document-preview-body" data-slot="dialog-body"></div>
    <footer data-slot="dialog-footer">
      <a class="document-pdf-action" data-slot="button" data-variant="outline" target="_blank" rel="noopener">Buka PDF</a>
    </footer>
  `;
  const close = iconButton('close', 'Tutup pratinjau');
  close.autofocus = true;
  close.addEventListener('click', () => dialog.close());
  dialog.querySelector('header').append(close);
  const title = dialog.querySelector('h2');
  const filename = dialog.querySelector('#' + id + '-filename');
  const body = dialog.querySelector('.document-preview-body');
  const footer = dialog.querySelector('footer');
  const pdf = footer.querySelector('a');
  stage.append(dialog);

  return function openDocument({ name, file, imageUrl, pdfUrl, sample }) {
    title.textContent = name;
    filename.textContent = file;
    showPreview(body, name, { imageUrl, pdfUrl, sample });
    footer.hidden = !pdfUrl;
    dialog.toggleAttribute('data-photo', Boolean(imageUrl && !pdfUrl));
    if (pdfUrl) {
      pdf.href = pdfUrl;
      pdf.textContent = sample ? 'Buka PDF contoh' : 'Buka PDF';
    }
    dialog.showModal();
  };
}

export function documentSelectButton(name, controls, onSelect) {
  const select = document.createElement('button');
  select.type = 'button';
  select.className = 'document-select';
  select.setAttribute('aria-label', 'Pilih berkas ' + name);
  select.setAttribute('aria-controls', controls);
  select.addEventListener('click', onSelect);
  return select;
}

export function documentViewButton(name, getDetails, openDocument, label = 'Lihat berkas') {
  const view = document.createElement('button');
  view.type = 'button';
  view.className = 'document-view';
  view.dataset.slot = 'button';
  view.dataset.variant = 'ghost';
  view.setAttribute('aria-haspopup', 'dialog');
  view.setAttribute('aria-label', label + ' ' + name);
  const eye = icon('eye');
  eye.dataset.icon = 'inline-start';
  view.append(eye, label);
  view.addEventListener('click', () => {
    const { file, media } = getDetails();
    openDocument({ name, file: media.sample ? file.split(' · ')[0] + ' · Berkas contoh' : file, ...media });
  });
  return view;
}

export function wireReadyDocuments(stage, getSelection, openDocument, uploadTarget) {
  const rows = stage.querySelectorAll('[data-layer^="Dokumen / Siap dikirim"], [data-layer^="Dokumen / Belum diunggah"], [data-layer^="Dokumen / Perlu revisi"], [data-layer^="Dokumen / Terverifikasi"]');
  for (const row of rows) {
    const rejected = row.dataset.layer.startsWith('Dokumen / Perlu revisi');
    const name = rejected ? documentName('graduation') : row.querySelector('[data-layer="Nama dokumen"]')?.textContent.trim();
    const file = row.querySelector('.file-label')?.textContent.trim();
    const badge = row.querySelector('[data-slot="badge"]');
    const kind = documentKind(name);
    if (!kind || !badge || !file || row.hasAttribute('data-action')) continue;
    if (uploadTarget && (!uploadTarget.only || uploadTarget.only === kind)) {
      const select = documentSelectButton(name, 'document-upload', event => uploadTarget.select(kind, event.detail > 0));
      if (!uploadTarget.only) select.setAttribute('aria-pressed', String(kind === uploadTarget.kind));
      row.classList.add('document-upload-row');
      row.prepend(select);
    }
    if (row.dataset.layer.startsWith('Dokumen / Belum diunggah') && !badge.classList.contains('pmb-success-badge')) continue;
    const media = documentMedia(name, getSelection(name));

    badge.parentElement.classList.add('document-view-group');
    badge.after(documentViewButton(name, () => ({ file, media }), openDocument));
  }
}
