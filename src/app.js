import { draw, firstText } from './render.js';
import { closeChoices, icon, iconButton, selectMenu } from './controls.js';
import { enrichProgramCards, programs } from './programs.js';
import { demoStates, mountDemoControls } from './demo.js';
import { wirePaymentConfirmation, wirePortalNotifications, wireReviewEdit } from './portal-controls.js';
import { allowsMotion, announce, dismissNotice, fetchJSON, finishPageLoad, setTaskStatus, showLoadError, startPageLoad } from './feedback.js';
import { appPathname, sitePath } from './site-path.js';

const routes = await fetchJSON(sitePath('/design/routes.json'));
const byKey = new Map(routes.map(row => [row[0], row]));
const byPath = new Map(routes.map(row => [row[1], row[0]]));
const byFrame = new Map(routes.flatMap(([key, , ...ids]) => ids.filter(Boolean).map(id => [id, key])));
const app = document.querySelector('#app');
const catalogStatus = document.querySelector('#catalog-status');
const picker = document.querySelector('#file-picker');
const restart = document.querySelector('#restart-demo');
const sessionKey = 'pmb-uii-demo';
const initialParams = new URLSearchParams(location.search);
const preview = demoStates.get(initialParams.get('demo'));
const assets = new Map();
const defaults = {
  name: 'Nadia Ayu Pramesti', email: 'nadia.ayu@example.com', phone: '0812 3456 7890',
  school: 'SMA Negeri 1 Yogyakarta', niu: '26008420', phase: 'draft', program: 'informatika',
  photo: 'Foto_Nadia.jpg · 840 KB', replacement: 'SKL_Nadia_revisi.pdf · 2,1 MB'
};
const filterDefaults = { faculty: 'Semua fakultas', track: 'Semua jalur', wave: 'Gelombang 2', status: 'Sedang dibuka' };
let saved;
try { saved = JSON.parse(sessionStorage.getItem(sessionKey) || '{}'); } catch { saved = {}; }
const state = preview
  ? { ...defaults, program: saved?.program || defaults.program, ...preview.patch }
  : { ...defaults, ...saved };
const filter = { ...filterDefaults };
let filterDraft = { ...filter };
const fields = { password: 'demoPMB123', confirm: 'demoPMB123' };
const touched = new Set();
let query = '';
let key = 'catalog';
let screenKey = '';
let visiblePath;
let browsingProgram = state.program;
let displayedPrograms = [];
const menuOrigins = {
  'menu-detail': 'detail', 'menu-form': 'form', 'menu-draft': 'draft', 'menu-pay': 'pay',
  'menu-upload': 'upload', 'menu-sent': 'waiting', 'menu-revision': 'revision'
};
const filterLevels = { 'filter-s1': 's1', 'filter-s2': 's2', 'filter-s3': 's3' };
let pendingFile;
let uploadError = '';
let generation = 0;
let timer;
let copyTimer;
let pendingSubmission;
let actions = new Map();

const normalize = value => value.normalize('NFKD').toLowerCase().trim();
const isCatalog = value => ['catalog', 's1', 's2', 's3'].includes(value);
const isFilter = value => value.startsWith('filter');
const isMenu = value => value.startsWith('menu-');
const isPublic = value => isCatalog(value) || ['detail', 'login', 'create', 'niu', 'public-help'].includes(value) || isFilter(value) || ['menu-public', 'menu-detail'].includes(value);
const stages = { draft: 'draft', bill: 'bill', paid: 'bill', waiting: 'waiting', revision: 'revision', accepted: 'accepted', declined: 'declined' };
const documentsByPhase = { paid: 'upload', waiting: 'sent', revision: 'replace', accepted: 'sent', declined: 'sent' };
const save = () => {
  if (preview) return;
  try { sessionStorage.setItem(sessionKey, JSON.stringify(state)); }
  catch { /* Continue with the current in-memory registration. */ }
};
const ringkasan = () => stages[state.phase] || 'draft';
const paymentConfirmed = () => Object.hasOwn(documentsByPhase, state.phase);
const paymentNextLabel = () => state.phase === 'paid' ? 'Lanjut unggah berkas' : 'Lihat status pendaftaran';
const formSaved = () => state.phase === 'bill' || paymentConfirmed();
const viewingSavedForm = () => key === 'form' && formSaved();
const createBillLabel = 'Buat formulir dan tagihan';
const returnToSummaryLabel = 'Kembali ke ringkasan';
const dims = matchMedia('(max-width: 1023px)');
const shortPortal = matchMedia('(max-height: 420px)');
history.scrollRestoration = 'manual';

function demoReturnPath() {
  const home = sitePath('/');
  try {
    const url = new URL(initialParams.get('kembali') || home, location.origin);
    if (url.origin === location.origin && url.pathname.startsWith(home) && !url.pathname.startsWith('//') && !url.searchParams.has('demo')) {
      return url.pathname + url.search;
    }
  } catch { /* Use the catalog when the return address is invalid. */ }
  return home;
}

function routePath(route) {
  return sitePath(route === 'detail' ? '/program-studi/' + browsingProgram : byKey.get(route)[1]);
}

mountDemoControls({
  active: preview,
  onSelect(spec) {
    const params = new URLSearchParams({
      demo: spec.id,
      kembali: preview ? demoReturnPath() : location.pathname + location.search
    });
    const target = routePath(spec.route) + '?' + params;
    if (preview) location.replace(target);
    else location.assign(target);
  },
  onExit() { location.replace(demoReturnPath()); }
});

restart.prepend(icon('restart'));
restart.addEventListener('click', () => {
  try { sessionStorage.removeItem(sessionKey); }
  catch { /* Reloading also resets the in-memory registration. */ }
  location.replace(sitePath('/'));
});

function statusFromURL() {
  const status = new URLSearchParams(location.search).get('status');
  return { draf: 'draft', tagihan: 'bill', unggah: 'paid', 'menunggu-verifikasi': 'waiting',
    'perlu-revisi': 'revision', diterima: 'accepted', 'tidak-diterima': 'declined' }[status];
}

function resolvePath() {
  const path = appPathname().replace(/\/$/, '') || '/';
  const slug = path.match(/^\/program-studi\/([a-z-]+)$/)?.[1];
  if (slug && Object.hasOwn(programs, slug)) {
    browsingProgram = slug;
    return 'detail';
  }
  if (path === '/portal') {
    const demo = statusFromURL();
    if (demo) { state.phase = demo; save(); }
    return ringkasan();
  }
  return byPath.get(path) || 'catalog';
}

function thumbnailId(routeKey) {
  const [, , desktop, mobile] = byKey.get(routeKey) || byKey.get('catalog');
  const compact = dims.matches || (!isPublic(routeKey) && shortPortal.matches);
  return (compact ? mobile : desktop) || mobile || desktop;
}

function getFrame(id) {
  if (!assets.has(id)) {
    assets.set(id, fetchJSON(sitePath('/design/screens/' + id.replace(':', '-') + '.json'))
      .then(frame => isCatalog(byFrame.get(id)) ? enrichProgramCards(frame) : frame)
      .catch(error => {
        assets.delete(id);
        throw error;
      }));
  }
  return assets.get(id);
}

function matchingPrograms(choices = filter, level = key) {
  if (['s2', 's3', 'filter-s2', 'filter-s3'].includes(level)) return [];
  const filtersExclude = !['Semua fakultas', 'Fakultas Teknologi Industri'].includes(choices.faculty) ||
    !['Semua jalur', 'PBT'].includes(choices.track) || !['Semua gelombang', 'Gelombang 2'].includes(choices.wave) ||
    !['Semua status', 'Sedang dibuka'].includes(choices.status);
  if (filtersExclude) return [];
  return Object.keys(programs).filter(slug => normalize(programs[slug].name).includes(normalize(query)));
}

function resultKey() {
  if (isCatalog(key) && key !== 's2' && key !== 's3' && !matchingPrograms().length) return 's3';
  return key;
}

function portalShell(stage) {
  stage.classList.add('portal-stage');
  const scroll = document.createElement('section');
  scroll.className = 'portal-scroll';
  scroll.setAttribute('aria-label', 'Konten portal pendaftar');
  scroll.tabIndex = 0;
  const workspace = [...stage.children].find(el => el.dataset.layer === 'Workspace');
  if (workspace) {
    workspace.classList.add('portal-workspace');
    const sidebar = [...workspace.children].find(el => el.dataset.layer === 'Desktop / Sidebar');
    if (sidebar) {
      sidebar.setAttribute('role', 'navigation');
      sidebar.setAttribute('aria-label', 'Menu portal pendaftar');
      sidebar.classList.add('portal-sidebar');
      const active = key === 'form' ? '[data-layer="Formulir pendaftaran"]' : '[data-layer*=" / Aktif / "]';
      sidebar.querySelector(active)?.setAttribute('aria-current', 'page');
    }
    const footer = [...stage.children].find(el => el.tagName === 'FOOTER');
    const copyright = footer?.querySelector('[data-layer="Hak cipta sidebar"]');
    if (copyright && sidebar) {
      copyright.classList.add('sidebar-copyright');
      sidebar.append(copyright);
    }
    footer?.querySelector('[data-layer="Sidebar / Full height footer"]')?.remove();
    if (footer) footer.classList.add('portal-footer');
    for (const child of [...workspace.children]) {
      if (child !== sidebar) scroll.append(child);
    }
    if (footer) scroll.append(footer);
    workspace.append(scroll);
  } else {
    for (const child of [...stage.children]) {
      if (child.tagName !== 'HEADER') scroll.append(child);
    }
    stage.append(scroll);
  }
}

function pagePosition(trigger) {
  const focus = trigger ?? document.activeElement;
  return {
    scroll: app.querySelector('.portal-scroll')?.scrollTop ?? scrollY,
    action: focus?.dataset.action,
    label: focus?.getAttribute('aria-label'),
    query,
    filter: { ...filter },
    filterDraft: { ...filterDraft }
  };
}

function navigate(next, { replace = false, keepScroll = false, motion = false, trigger, notice } = {}) {
  if (!byKey.has(next)) return;
  const previous = key;
  const path = routePath(next);
  const temporary = isMenu(next) || isFilter(next);
  const wasTemporary = isMenu(previous) || isFilter(previous);
  const replaceEntry = replace || (isFilter(previous) && isFilter(next)) || (wasTemporary && !temporary);
  if (location.pathname !== path && !replaceEntry) {
    history.replaceState({ ...history.state, pmbPosition: pagePosition(trigger) }, '');
  }
  if (!isFilter(key) && isFilter(next)) {
    filterDraft = { ...filter };
  }
  if (next !== key) {
    dismissNotice();
    touched.clear();
    uploadError = '';
  }
  key = next;
  if (location.pathname !== path) {
    const query = preview ? '?' + new URLSearchParams({ demo: preview.id, kembali: demoReturnPath() }) : '';
    const hasPrevious = !replaceEntry || !!history.state?.pmbPrevious;
    history[replaceEntry ? 'replaceState' : 'pushState']({ pmbPrevious: hasPrevious }, '', path + query);
  }
  return render({ motion, keepScroll, focusHeading: !keepScroll, notice });
}

function closeTemporaryPage(motion) {
  if (history.state?.pmbPrevious) return history.back();
  return navigate(menuOrigins[key] || filterLevels[key] || 'catalog', { replace: true, motion });
}

function updateSearch(value, immediate = false) {
  query = value;
  clearTimeout(timer);
  if (immediate) return render({ catalogUpdate: true });
  timer = setTimeout(() => { if (isCatalog(key)) render({ catalogUpdate: true }); }, 110);
}

const fieldNames = {
  'Cari program studi': 'search', 'Nomor Induk Utama (NIU)': 'niu', 'Nama lengkap': 'name',
  'Nama lengkap sesuai ijazah': 'name', 'Email aktif': 'email', 'Nomor WhatsApp': 'phone',
  'Asal sekolah / perguruan tinggi': 'school', 'Kata sandi': 'password', 'Konfirmasi kata sandi': 'confirm'
};
const selectOptions = {
  faculty: ['Semua fakultas', 'Fakultas Teknologi Industri', 'Fakultas Hukum', 'Fakultas Bisnis dan Ekonomika'],
  track: ['Semua jalur', 'PBT', 'CBT', 'PSB'],
  wave: ['Semua gelombang', 'Gelombang 1', 'Gelombang 2', 'Gelombang 3'],
  status: ['Semua status', 'Sedang dibuka', 'Ditutup']
};
const filterLabels = { 'Fakultas': 'faculty', 'Jalur masuk': 'track', 'Gelombang': 'wave', 'Gelombang pendaftaran': 'wave', 'Status pendaftaran': 'status' };

function selectFor(node) {
  if (!/^Field \/ down$/i.test(node[1])) return null;
  const label = node[5]?.find(n => n[2] === 'TEXT')?.[4].t;
  const name = filterLabels[label];
  if (!name) return null;
  const source = isCatalog(key) || isFilter(key);
  if (source) {
    const values = isFilter(key) ? filterDraft : filter;
    return { name, label, options: selectOptions[name].map(value => ({ value })), value: values[name] };
  }
  const current = name === 'track' ? 'PBT' : 'Gelombang 2';
  const inactive = name === 'track' ? ['CBT', 'PSB'] : ['Gelombang 1', 'Gelombang 3'];
  const options = [{ value: current }, ...inactive.map(value => ({ value, disabled: true, detail: 'Tidak tersedia di demo' }))];
  return { name, label, options, value: current };
}

function fieldFor(node, parents) {
  const [input, container] = parents;
  if (input?.[1] !== 'Input control' || ['TEXT'].includes(container?.[2])) return null;
  if (!['login', 'create', 'form'].includes(key) && !isCatalog(key)) return null;
  const label = container?.[5]?.find(c => c[2] === 'TEXT')?.[4].t;
  const name = fieldNames[label];
  if (!name) return null;
  return { name, label };
}

function input(field) {
  const { name, label } = field;
  const el = document.createElement('input');
  el.className = 'edit';
  el.setAttribute('aria-label', label);
  el.dataset.field = name;
  el.autocomplete = {
    name: 'name', email: 'email', phone: 'tel',
    password: key === 'login' ? 'current-password' : 'new-password', confirm: 'new-password'
  }[name] || 'off';
  el.spellcheck = false;
  if (name === 'search') {
    el.type = 'search';
    el.enterKeyHint = 'search';
    el.placeholder = 'Nama program studi';
    el.value = query;
    el.addEventListener('input', event => {
      if (!event.isComposing && el.value !== query) updateSearch(el.value);
    });
    el.addEventListener('compositionend', () => updateSearch(el.value));
    el.addEventListener('keydown', event => {
      if (event.isComposing || !['Enter', 'Escape'].includes(event.key)) return;
      if (event.key === 'Escape' && !el.value) return;
      event.preventDefault();
      if (event.key === 'Escape') {
        el.value = '';
        el.dispatchEvent(new Event('input'));
      }
      updateSearch(el.value, true);
    });
  } else {
    el.type = name === 'password' || name === 'confirm' ? 'password'
      : name === 'email' ? 'email' : name === 'phone' ? 'tel' : 'text';
    el.value = state[name] ?? fields[name] ?? '';
    if (viewingSavedForm()) {
      el.readOnly = true;
      return el;
    }
    if (name === 'niu') el.inputMode = 'numeric';
    el.enterKeyHint = 'go';
    el.required = true;
    el.addEventListener('input', () => {
      if (name in fields) fields[name] = el.value;
      else { state[name] = el.value; save(); }
      if (touched.has(name)) showFieldError(el);
      if (name === 'password' && touched.has('confirm')) {
        const confirmation = app.querySelector('[data-field="confirm"]');
        if (confirmation) showFieldError(confirmation);
      }
    });
    el.addEventListener('blur', event => {
      // A submit validates every field. Keep the button in place until its click is delivered.
      if (event.relatedTarget?.matches('[data-action]')) return;
      if (!el.value && !touched.has(name)) return;
      touched.add(name);
      showFieldError(el);
    });
    el.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.isComposing || event.repeat) return;
      const pattern = { login: /Masuk dan isi/, create: /Buat NIU/, form: /Buat formulir dan tagihan/ }[key];
      const action = pattern && [...actions].find(([, entry]) => pattern.test(entry.label));
      if (action) runAction(app.querySelector(`[data-action="${CSS.escape(action[0])}"]`));
    });
  }
  return el;
}

function select(spec, field) {
  selectMenu(field, spec, (value, pointer) => {
    if (isFilter(key)) {
      filterDraft[spec.name] = value;
      syncFilterCount(app, true);
      return;
    }
    if (!isCatalog(key)) return;
    filter[spec.name] = value;
    clearTimeout(timer);
    render({ catalogUpdate: true, motion: pointer });
  });
}

function fieldError(el) {
  const name = el.dataset.field;
  const value = el.value.trim();
  if (!value) return 'Kolom ini wajib diisi.';
  if (name === 'email' && el.validity.typeMismatch) return 'Masukkan alamat email yang valid, misalnya nama@email.com.';
  if (name === 'phone' && !/^\+?\d{8,15}$/.test(value.replace(/[\s()-]/g, ''))) return 'Masukkan nomor telepon dengan 8–15 digit.';
  if (name === 'niu' && !/^\d{8}$/.test(value)) return 'Masukkan 8 digit Nomor Induk Utama.';
  if (name === 'password' && key === 'create' && value.length < 8) return 'Kata sandi minimal 8 karakter.';
  if (name === 'confirm' && el.value !== fields.password) return 'Konfirmasi kata sandi harus sama.';
  return '';
}

function showFieldError(el) {
  const message = fieldError(el);
  const note = el.closest('.web-field')?.querySelector('.field-error');
  if (note) {
    note.hidden = !message;
    if (note.textContent !== message) note.textContent = message;
  }
  if (message) el.setAttribute('aria-invalid', 'true');
  else el.removeAttribute('aria-invalid');
  return message;
}

function wireFields(stage) {
  for (const el of stage.querySelectorAll('input[data-field]')) {
    const name = el.dataset.field;
    const control = el.closest('[data-layer="Input control"]');
    const field = control.parentElement;
    control.classList.add('web-control');
    field.classList.add('web-field');
    el.id = 'pmb-input-' + name;
    const label = field.firstElementChild;
    if (label !== control) {
      label.id = 'pmb-label-' + name;
      el.setAttribute('aria-labelledby', label.id);
      label.addEventListener('click', () => el.focus());
    }
    control.addEventListener('click', event => {
      if (!event.target.closest('button, input')) el.focus();
    });
    if (el.readOnly) continue;
    if (name === 'search') {
      const clear = iconButton('close', 'Hapus pencarian');
      clear.classList.add('clear-search');
      const magnifier = control.querySelector('[data-layer^="Icon / search"]');
      const syncClear = () => {
        clear.hidden = !el.value;
        if (magnifier) magnifier.toggleAttribute('data-hidden', !!el.value);
      };
      clear.addEventListener('click', () => {
        el.value = '';
        syncClear();
        updateSearch('', true);
        el.focus();
      });
      el.addEventListener('input', syncClear);
      control.append(clear);
      syncClear();
      continue;
    }
    const error = document.createElement('p');
    error.className = 'field-error';
    error.id = 'pmb-error-' + name;
    error.hidden = true;
    error.setAttribute('aria-live', 'polite');
    field.append(error);
    el.setAttribute('aria-describedby', error.id);
    if (touched.has(name)) showFieldError(el);
    if (['password', 'confirm'].includes(name)) {
      const accessibleName = name === 'confirm' ? 'konfirmasi kata sandi' : 'kata sandi';
      const toggle = iconButton('eye', 'Tampilkan ' + accessibleName);
      toggle.classList.add('password-toggle');
      toggle.append(icon('eyeOff'));
      toggle.setAttribute('aria-controls', el.id);
      toggle.addEventListener('click', event => {
        const visible = el.type === 'password';
        toggle.toggleAttribute('data-keyboard', event.detail === 0);
        el.type = visible ? 'text' : 'password';
        toggle.classList.toggle('revealed', visible);
        toggle.setAttribute('aria-label', (visible ? 'Sembunyikan ' : 'Tampilkan ') + accessibleName);
      });
      control.append(toggle);
    }
  }
}

function syncFilterCount(stage, speak = false) {
  const button = stage.querySelector('[data-layer="Action / Tampilkan hasil"]');
  const copy = button?.querySelector('.copy');
  if (!copy) return;
  const count = matchingPrograms(filterDraft).length;
  const text = 'Tampilkan ' + count + ' program';
  button.classList.add('filter-result-action');
  copy.textContent = text;
  button.setAttribute('aria-label', text);
  if (speak) catalogStatus.textContent = count ? count + ' program sesuai pilihan filter.' : 'Belum ada program dengan pilihan filter ini.';
}

const savedFormCopy = {
  'Lengkapi formulir pendaftaran': 'Formulir pendaftaran',
  '1. Data calon mahasiswa': 'Data calon mahasiswa',
  'Data akunmu sudah terisi. Lengkapi data pendidikan sebelum membuat tagihan.': 'Formulir sudah tersimpan.',
  [createBillLabel]: returnToSummaryLabel
};

function textValue(node, parents) {
  const data = node[4];
  let value = data.t;
  if (parents[0]?.[1] === 'Search result heading' && /^\d.*(?:program studi|contoh)$/.test(value)) {
    return displayedPrograms.length + ' program studi';
  }
  if (isCatalog(key) && value === 'Coba kata kunci lain atau hapus sebagian filter.' && query.trim()) {
    return `Tidak ada hasil untuk “${query.trim().slice(0, 64)}”. Coba kata kunci lain atau reset pencarian.`;
  }
  if (key === 'detail') {
    const program = programs[browsingProgram];
    if (value === programs.informatika.overview) return program.overview;
    value = value.replaceAll('Informatika', program.name);
  } else if (!isPublic(key) || ['login', 'create', 'niu'].includes(key)) {
    value = value.replaceAll('Informatika', programs[state.program].name);
  }
  if (key === 'upload' && state.photoReady) {
    if (value === '3 dari 4 siap') return '4 dari 4 siap';
    if (value === 'Belum diunggah') return 'Siap dikirim';
    if (value === 'JPG / PNG · Maks. 5 MB' && parents[0]?.[1] === 'Document identity') return state.photo;
  }
  if (parents[0]?.[1] === 'Input control') {
    const choice = selectFor(parents[1] || []);
    if (choice) return choice.value;
  }
  if (value.includes(defaults.name)) value = value.replaceAll(defaults.name, state.name || defaults.name);
  if (value.includes(defaults.email)) value = value.replaceAll(defaults.email, state.email || defaults.email);
  if (value.includes(defaults.school)) value = value.replaceAll(defaults.school, state.school || defaults.school);
  if (value.includes(defaults.niu)) value = value.replaceAll(defaults.niu, state.niu || defaults.niu);
  if (value.includes(defaults.photo)) return value.replaceAll(defaults.photo, state.photo);
  if (value.includes(defaults.replacement)) return value.replaceAll(defaults.replacement, state.replacement);
  if (['waiting', 'sent'].includes(key) && state.revised && value.startsWith('SKL_Nadia.pdf')) return state.replacement;
  if (viewingSavedForm()) {
    if (value === 'Pembayaran tersedia setelah tagihan dibuat. Unggah berkas tersedia setelah pembayaran dikonfirmasi.') {
      return paymentConfirmed() ? 'Pembayaran lunas.' : 'Tagihan formulir sudah dibuat.';
    }
    return Object.hasOwn(savedFormCopy, value) ? savedFormCopy[value] : value.replace('. Periksa data dari akunmu, lalu buat tagihan formulir.', '');
  }
  if (key === 'pay' && paymentConfirmed()) {
    if (value === 'Formulir berhasil dibuat') return 'Pembayaran terkonfirmasi';
    if (value === 'Cek status pembayaran') return paymentNextLabel();
    if (value.includes('Unggah berkas tersedia setelah pembayaran dikonfirmasi.')) {
      return value.replace('Unggah berkas tersedia setelah pembayaran dikonfirmasi.', '');
    }
    if (value === 'Hubungi PMB jika pembayaran belum tercatat.') return 'Hubungi PMB jika ada pertanyaan tentang pembayaranmu.';
  }
  if (key === 'bill' && state.phase === 'paid') {
    const paid = {
      'Formulir sudah dibuat. Selesaikan pembayaran sebelum mengunggah berkas.': 'Pembayaran sudah dikonfirmasi. Lanjutkan dengan mengunggah berkas.',
      'Menunggu pembayaran': 'Pembayaran lunas',
      'Belum dibayar': 'Sudah dibayar',
      'Tagihan formulir sudah tersedia. Dokumen bisa diunggah setelah pembayaran dikonfirmasi.': 'Formulir sudah lunas. Lengkapi berkas sebelum mengirim pendaftaran.',
      'Lihat tagihan': 'Unggah',
      'Tagihan formulir dibuat': 'Pembayaran formulir berhasil'
    };
    return paid[value] || value;
  }
  return value;
}

function actionFor(node, parents) {
  const [, name, , , data] = node;
  if (data.program) return ['PROGRAM', data.program];
  if (parents[0]?.[1] === 'Active filters' && isCatalog(key)) {
    const level = { Semua: 'catalog', S1: 's1', S2: 's2', S3: 's3' }[firstText(node)];
    if (level) return ['NODE', byKey.get(level)[2], 'NAVIGATE'];
  }
  if (/^Icon \/ copy/.test(name)) return ['COPY', '900202600842'];
  const group = parents[0]?.[1];
  if (group === 'Desktop / Sidebar' || group === 'Pendaftaran / grup') {
    if (name === 'Dokumen persyaratan' || name.startsWith('Navigasi / Dokumen / Default /')) {
      return paymentConfirmed() ? ['NODE', byKey.get(documentsByPhase[state.phase])[2], 'NAVIGATE'] : null;
    }
    if ((key === 'form' || key === 'menu-form') && formSaved() &&
      (name === 'Pembayaran' || name.startsWith('Navigasi / Pembayaran /'))) {
      return ['NODE', byKey.get('pay')[2], 'NAVIGATE'];
    }
  }
  if (!data.a?.length) return null;
  if (key === 'bill' && state.phase === 'paid' && name === 'Action / Lihat tagihan') {
    return ['NODE', '14001:1300', 'NAVIGATE'];
  }
  if (key === 'pay' && paymentConfirmed() && name === 'Action / Cek status pembayaran') {
    return ['NODE', byKey.get(state.phase === 'paid' ? 'upload' : ringkasan())[2], 'NAVIGATE'];
  }
  const first = data.a[0];
  if (first?.[0] === 'NODE' && !first[2]?.includes('SCROLL') && !byFrame.has(first[1])) return null;
  return first;
}

function actionLabel(node) {
  const t = firstText(node);
  if (viewingSavedForm() && t === createBillLabel) return returnToSummaryLabel;
  if (key === 'pay' && paymentConfirmed() && t === 'Cek status pembayaran') return paymentNextLabel();
  if (key === 'bill' && state.phase === 'paid' && t === 'Lihat tagihan') return 'Unggah';
  if (node[4].program) return programs[node[4].program].name;
  if (/^Action \/ /.test(node[1]) && t) return t;
  if (/^(Icon \/ copy)/.test(node[1])) return 'Salin nomor virtual account';
  if (/^(Dokumen \/ Belum diunggah)/.test(node[1])) return 'Unggah pas foto terbaru';
  return t || node[1];
}

function activeTabs(stage, frameKey) {
  if (!isCatalog(key)) return;
  const tabs = stage.querySelector('[data-layer="Active filters"]');
  if (!tabs) return;
  const active = key === 'catalog' ? 'Semua' : key.toUpperCase();
  for (const child of tabs.children) {
    const t = child.innerText.trim();
    if (!['Semua', 'S1', 'S2', 'S3'].includes(t)) continue;
    if (child.hasAttribute('data-action')) child.setAttribute('aria-pressed', String(t === active));
    if (key === frameKey) continue;
    child.style.backgroundColor = t === active ? '#edf3fb' : 'transparent';
    child.style.borderRadius = '999px';
    const caption = child.querySelector('.text');
    if (caption) caption.style.color = t === active ? '#0b3692' : '#4d5665';
  }
}

const progressSteps = { draft: 2, bill: 2, pay: 2, upload: 3, review: 3, revision: 3, 'review-revision': 3, waiting: 4 };

function updateProgress(stage, previousKey, next, motion) {
  const steps = stage.querySelector('[data-layer="Registration progress"] > [data-layer="Steps"]');
  if (!steps) return;
  const active = progressSteps[next];
  const before = progressSteps[previousKey];
  steps.setAttribute('role', 'list');
  steps.setAttribute('aria-label', 'Tahap pendaftaran');
  for (const item of steps.querySelectorAll(':scope > [data-layer^="Step "]')) {
    const index = Number(item.dataset.layer.slice(5));
    item.setAttribute('role', 'listitem');
    item.querySelector('[data-layer="Step marker"]')?.setAttribute('aria-hidden', 'true');
    if (index === active) item.setAttribute('aria-current', 'step');
    else {
      const status = document.createElement('span');
      status.className = 'sr-only';
      status.textContent = index < active ? 'Selesai' : 'Belum dimulai';
      item.append(status);
    }
  }
  for (const [index, connector] of [...steps.querySelectorAll('[data-layer="Connector"]')].entries()) {
    connector.parentElement.setAttribute('aria-hidden', 'true');
    if (motion && before && index + 1 >= before && index + 1 < active) {
      connector.style.setProperty('--step-fill', connector.style.backgroundColor);
      connector.setAttribute('data-advancing', '');
    }
  }
}

function restoreFocus(stage, previous) {
  if (!previous) return;
  const attribute = ['data-field', 'data-control', 'data-action'].find(name => previous.hasAttribute(name));
  if (!attribute) return;
  const value = CSS.escape(previous.getAttribute(attribute));
  const selector = `[${attribute}="${value}"]`;
  const label = previous.getAttribute('aria-label');
  const target = stage.querySelector(selector) ||
    (attribute === 'data-action' && label && stage.querySelector(`[data-action][aria-label="${CSS.escape(label)}"]`));
  target?.focus({ preventScroll: true });
  if (previous.type === 'search' && target) target.setSelectionRange(previous.selectionStart, previous.selectionEnd);
}

function catalogFeedback(stage) {
  if (!isCatalog(key)) return;
  const count = Number(key !== 'catalog') + Object.keys(filter).filter(name => filter[name] !== filterDefaults[name]).length;
  const filterButton = stage.querySelector('[data-layer="Action / Filter"]');
  if (filterButton && count) {
    const badge = document.createElement('span');
    badge.className = 'filter-count';
    badge.textContent = count;
    badge.setAttribute('aria-hidden', 'true');
    filterButton.setAttribute('aria-description', count + ' filter aktif');
    filterButton.append(badge);
  }
  const heading = stage.querySelector('[data-layer="Search result heading"]');
  if (heading && (count || query.trim()) && ![...heading.children].some(el => /^\d+ program studi$/.test(el.textContent))) {
    const total = document.createElement('span');
    total.className = 'catalog-total';
    total.textContent = displayedPrograms.length + ' program studi';
    heading.append(total);
  }
}

function revealUpload(motion) {
  const attach = app.querySelector('[data-layer="Action / Pilih berkas"]');
  if (!attach) return;
  attach.focus({ preventScroll: true });
  attach.closest('.upload-zone')?.scrollIntoView({ block: 'center', behavior: allowsMotion(motion) ? 'smooth' : 'instant' });
}

function successBadge(badge) {
  if (!badge) return;
  badge.classList.add('pmb-success-badge');
  const symbol = badge.querySelector('[data-layer^="Icon /"]');
  if (symbol) symbol.replaceChildren(icon('check'));
}

function wireNIUCopy(stage, entries) {
  const number = stage.querySelector('[data-layer="Akun pendaftar"] > [data-layer="26008420"]');
  if (!number) return;
  const copy = iconButton('copy', 'Salin NIU');
  copy.classList.add('niu-copy');
  copy.dataset.action = 'copy-niu';
  copy.append(icon('check'));
  const row = document.createElement('div');
  row.className = 'niu-number';
  number.before(row);
  row.append(number, copy);
  entries.set(copy.dataset.action, { action: ['COPY', state.niu], label: 'Salin NIU' });
}

const resultArea = '[data-layer="Program discovery"] > :is([data-layer="Program results"], [data-layer="Search empty"])';

function replaceCatalogResults(current, next, nextActions) {
  if (!current) return false;
  const sections = ['[data-layer="Search result heading"]', '[data-layer="Active filters"]', resultArea];
  const parts = sections.map(selector => [current.querySelector(selector), next.querySelector(selector)]);
  if (parts.some(([before, after]) => !before || !after)) return false;
  for (const [before, after] of parts) {
    before.querySelectorAll('[data-action]').forEach(el => actions.delete(el.dataset.action));
    after.querySelectorAll('[data-action]').forEach(el => actions.set(el.dataset.action, nextActions.get(el.dataset.action)));
    before.replaceWith(after);
  }
  return true;
}

async function render(options = {}) {
  const { motion: pointer = false, keepScroll = true, focusHeading = false, pickedFile = false, catalogUpdate = false, resume, notice } = options;
  const token = ++generation;
  const motion = allowsMotion(pointer);
  const path = routePath(key);
  const changingPage = !!visiblePath && path !== visiblePath;
  const next = resultKey();
  app.toggleAttribute('data-navigating', changingPage);
  startPageLoad(motion || !visiblePath);
  try {
    const frame = await getFrame(thumbnailId(next));
    if (token !== generation) return;
    if (next !== resultKey()) return render({ ...options, motion: false });
    const previousKey = screenKey;
    const previousScroll = keepScroll && previousKey === next ? app.querySelector('.portal-scroll')?.scrollTop : 0;
    const previousFocus = app.contains(document.activeElement) ? document.activeElement : null;
    const previousPrograms = displayedPrograms;
    const current = !changingPage && catalogUpdate ? app.querySelector('.stage') : null;
    displayedPrograms = isCatalog(key) ? matchingPrograms() : [];
    const savedForm = viewingSavedForm();
    closeChoices();
    const nextActions = new Map();
    const stage = draw(frame, {
      actions: nextActions, fieldFor, input, selectFor, select, copy: textValue, actionFor, actionLabel,
      skip: node => (savedForm && ['Choose payment', 'Secure payment'].includes(node[1])) ||
        (!!node[4].program && !displayedPrograms.includes(node[4].program))
    });
    stage.classList.toggle('saved-form', savedForm);
    if (savedForm || (key === 'menu-form' && formSaved())) {
      stage.querySelector('[data-action][aria-label="Pembayaran"]')?.style.removeProperty('opacity');
    }
    const documentLink = stage.querySelector('[data-layer^="Navigasi / Dokumen / Default /"], [data-layer="Pendaftaran / grup"] > [data-layer="Dokumen persyaratan"]');
    if (documentLink?.hasAttribute('data-action')) {
      documentLink.style.removeProperty('opacity');
    } else if (documentLink) {
      documentLink.style.opacity = '.62';
      documentLink.setAttribute('role', 'button');
      documentLink.setAttribute('aria-disabled', 'true');
    }
    activeTabs(stage, next);
    wireFields(stage);
    catalogFeedback(stage);
    if (key === 'niu') wireNIUCopy(stage, nextActions);
    if (key === 'pay' && paymentConfirmed()) {
      wirePaymentConfirmation(stage, { phase: state.phase, applicant: state.name || defaults.name });
    }
    for (const trigger of stage.querySelectorAll('[data-layer^="Icon / copy"][data-action]')) {
      trigger.classList.add('copy-action');
      const check = icon('check');
      check.classList.add('copied-icon');
      trigger.append(check);
    }
    if (isFilter(key)) syncFilterCount(stage);
    if (key === 'upload' || key === 'replace') wireUpload(stage, nextActions, pickedFile && motion);
    if (key === 'review') wireReviewEdit(stage, pointer => {
      if (!pendingSubmission && key === 'review') navigate('upload', { motion: pointer })?.then(() => revealUpload(pointer));
    });
    updateProgress(stage, previousKey, next, motion);
    if (changingPage && motion && !keepScroll) {
      stage.querySelector('[data-layer="Section heading"], [data-layer="Filter heading"], [data-layer="Menu situs"]')
        ?.setAttribute('data-feedback-enter', '');
    }
    if (isMenu(key)) {
      const menu = stage.querySelector('[data-layer="Menu situs"]');
      menu?.setAttribute('role', 'navigation');
      menu?.setAttribute('aria-label', isPublic(key) ? 'Menu utama PMB' : 'Menu portal pendaftar');
    }
    const portal = !isPublic(key);
    stage.classList.toggle('mobile-layout', frame[3][2] < 500);
    stage.classList.toggle('public-help', key === 'public-help');
    stage.classList.toggle('portal-help', key === 'help');
    if (portal) {
      portalShell(stage);
      wirePortalNotifications(stage, state.phase, (destination, pointer) => {
        if (pendingSubmission) return;
        if (key === 'replace' && destination === 'replace') revealUpload(pointer);
        else navigate(destination, { motion: pointer });
      });
    }
    const updatedCatalog = current?.classList.contains('mobile-layout') === stage.classList.contains('mobile-layout') &&
      replaceCatalogResults(current, stage, nextActions);
    const shown = updatedCatalog ? current : stage;
    if (!updatedCatalog) {
      const viewport = document.createElement('div');
      viewport.className = 'viewport';
      viewport.append(stage);
      app.replaceChildren(viewport);
      actions = nextActions;
    }
    visiblePath = path;
    screenKey = next;
    document.body.classList.toggle('portal-open', portal);
    if (!keepScroll) (app.querySelector('.portal-scroll') ?? window).scrollTo(0, resume?.scroll ?? 0);
    if (previousScroll) app.querySelector('.portal-scroll').scrollTop = previousScroll;
    if (!isCatalog(key)) catalogStatus.textContent = '';
    else if (previousKey && previousPrograms.join() !== displayedPrograms.join()) {
      catalogStatus.textContent = !displayedPrograms.length
        ? 'Tidak ada program studi yang sesuai.'
        : displayedPrograms.length + ' program studi tersedia.';
      if (motion) shown.querySelector(resultArea)?.setAttribute('data-feedback-enter', '');
    }
    const heading = shown.querySelector('h1');
    const pageTitle = heading?.textContent.trim().replace(/\s+/g, ' ') || frame[1].replace(/\s*\/\s*(Desktop|Mobile)$/, '');
    document.title = pageTitle + ' · PMB UII';
    document.body.style.backgroundColor = stage.style.backgroundColor || '#f6f7fa';
    const returnAction = resume?.action && (
      shown.querySelector(`[data-action="${CSS.escape(resume.action)}"]`) ||
      (resume.label && shown.querySelector(`[data-action][aria-label="${CSS.escape(resume.label)}"]`))
    );
    if (returnAction) returnAction.focus({ preventScroll: true });
    else if (focusHeading) {
      const title = heading ?? shown.querySelector('h2') ?? shown;
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    } else if (!previousFocus?.isConnected) restoreFocus(shown, previousFocus);
    if (notice) announce(notice, motion);
  } catch (error) {
    if (token === generation) {
      if (next !== resultKey()) return render({ ...options, motion: false });
      closeChoices();
      if (catalogUpdate && app.querySelector('.stage')) announce('Hasil belum dapat diperbarui. Tekan Enter untuk mencoba lagi.', motion);
      else showLoadError(pointer => render({ ...options, motion: pointer, focusHeading: true }));
      console.error(error);
    }
  } finally {
    if (token === generation) {
      app.removeAttribute('data-navigating');
      finishPageLoad();
    }
  }
}

function validate(labels) {
  let first;
  for (const label of labels) {
    const el = app.querySelector('[data-field="' + label + '"]');
    if (!el) continue;
    touched.add(label);
    if (showFieldError(el) && !first) first = el;
  }
  first?.focus();
  return !first;
}

const submissions = {
  create: { next: 'niu', pending: 'Membuat NIU…', fields: ['name', 'email', 'phone', 'password', 'confirm'] },
  login: { next: 'form', pending: 'Memeriksa akun…', fields: ['niu', 'password'] },
  form: { next: 'pay', pending: 'Membuat tagihan…', fields: ['name', 'email', 'phone', 'school'], done: 'Tagihan formulir berhasil dibuat.' },
  pay: { next: 'upload', pending: 'Memeriksa pembayaran…', done: 'Pembayaran terkonfirmasi.' },
  review: { next: 'waiting', pending: 'Mengirim berkas…', done: 'Berkas pendaftaran terkirim.' },
  'review-revision': { next: 'waiting', pending: 'Mengirim revisi…', done: 'Revisi terkirim untuk diverifikasi ulang.' }
};

function simulateSubmission(trigger, message, motion) {
  const duration = 420;
  const caption = trigger.querySelector('.copy');
  const originalLabel = trigger.getAttribute('aria-label');
  const originalCaption = caption?.textContent;
  const inputs = [...app.querySelectorAll('input[data-field]')];
  inputs.forEach(input => { input.readOnly = true; });
  trigger.setAttribute('aria-busy', 'true');
  trigger.setAttribute('aria-disabled', 'true');
  trigger.setAttribute('aria-label', message);
  trigger.setAttribute('data-submitting', '');
  trigger.style.setProperty('--submission-duration', duration + 'ms');
  trigger.toggleAttribute('data-motion', allowsMotion(motion));
  if (caption) caption.textContent = message;
  setTaskStatus(message);
  return new Promise(resolve => {
    const timeout = setTimeout(() => resolve(true), duration);
    pendingSubmission = {
      trigger,
      finish() {
        clearTimeout(timeout);
        resolve(false);
        inputs.forEach(input => { input.readOnly = false; });
        trigger.removeAttribute('aria-busy');
        trigger.removeAttribute('aria-disabled');
        trigger.removeAttribute('data-submitting');
        trigger.style.removeProperty('--submission-duration');
        trigger.removeAttribute('data-motion');
        if (originalLabel) trigger.setAttribute('aria-label', originalLabel);
        else trigger.removeAttribute('aria-label');
        if (caption) caption.textContent = originalCaption;
        setTaskStatus('');
        pendingSubmission = undefined;
      }
    };
  });
}

function filename(file) {
  const size = file.size >= 1024 * 1024
    ? (Math.round(file.size / (1024 * 102.4)) / 10).toLocaleString('id-ID') + ' MB'
    : Math.max(1, Math.round(file.size / 1024)).toLocaleString('id-ID') + ' KB';
  return file.name + ' · ' + size;
}

function pick(kind, motion, trigger) {
  pendingFile = { kind, motion, trigger };
  picker.accept = kind === 'photo' ? '.jpg,.jpeg,.png' : '.pdf,.jpg,.jpeg,.png';
  picker.value = '';
  picker.click();
}

function acceptFile(kind, file, motion) {
  if (!file || !kind || (kind === 'photo' ? key !== 'upload' : key !== 'replace')) return;
  const extension = file.name.toLowerCase().split('.').at(-1);
  const accepted = kind === 'photo' ? ['jpg', 'jpeg', 'png'] : ['pdf', 'jpg', 'jpeg', 'png'];
  const knownType = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', pdf: 'application/pdf' }[extension];
  if (!accepted.includes(extension) || (file.type && knownType !== file.type)) {
    uploadError = kind === 'photo' ? 'Pilih gambar JPG atau PNG.' : 'Pilih berkas PDF, JPG, atau PNG.';
  } else if (!file.size || file.size > 5 * 1024 * 1024) {
    uploadError = !file.size ? 'Berkas kosong. Pilih berkas lain.' : 'Ukuran berkas melebihi 5 MB.';
  } else {
    uploadError = '';
    state[kind] = filename(file);
    state[kind + 'Ready'] = true;
    save();
  }
  const current = key;
  const pickedFile = !uploadError;
  render({ pickedFile, motion }).then(() => {
    if (key !== current) return;
    app.querySelector('[data-layer="Action / Pilih berkas"]')?.focus({ preventScroll: true });
    if (pickedFile && app.querySelector('.upload-selection')) announce('Berkas siap ditinjau.', motion);
  });
}

picker.addEventListener('change', () => {
  if (pendingFile) acceptFile(pendingFile.kind, picker.files[0], pendingFile.motion);
  pendingFile = null;
});
picker.addEventListener('cancel', () => {
  pendingFile?.trigger.focus({ preventScroll: true });
  pendingFile = null;
});

function wireUpload(stage, nextActions, animateSelection) {
  const kind = key === 'upload' ? 'photo' : 'replacement';
  const ready = state[kind + 'Ready'];
  const attach = stage.querySelector('[data-layer="Action / Pilih berkas"]');
  const zone = stage.querySelector('[data-layer="Upload zone"]') ?? attach?.parentElement;
  if (!attach || !zone) return;
  zone.classList.add('upload-zone');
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
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    zone.removeAttribute('data-over');
    acceptFile(kind, event.dataTransfer.files[0], true);
  });
  if (uploadError) {
    const error = document.createElement('p');
    error.className = 'field-error upload-error';
    error.setAttribute('role', 'alert');
    error.textContent = uploadError;
    zone.append(error);
  }
  if (ready) {
    const item = document.createElement('div');
    item.className = 'upload-selection';
    item.toggleAttribute('data-feedback-enter', animateSelection);
    item.append(icon('check'));
    const file = document.createElement('span');
    file.textContent = state[kind];
    file.setAttribute('aria-label', 'Berkas siap: ' + state[kind]);
    const remove = iconButton('close', 'Hapus berkas terpilih');
    remove.addEventListener('click', event => {
      state[kind] = defaults[kind];
      state[kind + 'Ready'] = false;
      uploadError = '';
      save();
      render().then(() => {
        app.querySelector('[data-layer="Action / Pilih berkas"]')?.focus({ preventScroll: true });
        announce('Berkas terpilih dihapus.', event.detail > 0);
      });
    });
    item.append(file, remove);
    zone.insertBefore(item, attach.parentElement === zone ? attach : null);
    attach.querySelector('.copy').textContent = 'Ganti berkas';
    attach.setAttribute('aria-label', 'Ganti berkas');
    const photoRow = stage.querySelector('[data-layer^="Dokumen / Belum diunggah"]');
    if (photoRow) {
      successBadge(photoRow.querySelector('[data-layer="Badge / neutral-upload"]'));
      photoRow.setAttribute('aria-label', 'Ganti pas foto terbaru');
      const hint = photoRow.querySelector('[data-layer="Unggah"] .copy');
      if (hint) hint.textContent = 'Ganti';
    }
    if (key === 'replace') {
      const next = document.createElement('button');
      next.type = 'button';
      next.className = 'web-primary action-feedback';
      next.textContent = 'Tinjau revisi';
      next.addEventListener('click', event => navigate('review-revision', { motion: event.detail > 0 }));
      zone.append(next);
    }
  }
  const review = stage.querySelector('[data-layer="Action / Tinjau & kirim berkas"]');
  if (review) {
    review.setAttribute('role', 'button');
    review.setAttribute('aria-label', 'Tinjau & kirim berkas');
    review.setAttribute('aria-disabled', String(!ready));
    if (!ready) {
      const guidance = zone.querySelector('[data-layer="Unggah pas foto terbaru"]');
      if (guidance) {
        guidance.id = 'photo-required';
        review.setAttribute('aria-describedby', guidance.id);
      }
    }
    if (ready) {
      review.classList.add('web-primary', 'action-feedback');
      review.dataset.action = review.dataset.figmaId;
      review.tabIndex = 0;
      nextActions.set(review.dataset.action, { action: ['NODE', '14001:1503', 'NAVIGATE'], name: 'Tinjau unggahan', label: 'Tinjau & kirim berkas' });
    }
  }
}

function deleteFilters() {
  Object.assign(filter, filterDefaults);
  query = '';
}

function applyFilters(next, motion) {
  if (/Reset filter/i.test(next)) {
    filterDraft = { ...filterDefaults };
    return navigate('filter', { keepScroll: true, motion });
  }
  Object.assign(filter, filterDraft);
  return navigate(filterLevels[key] || 'catalog', { motion });
}

function chooseProgram(slug) {
  if (slug === state.program) return;
  const fields = ['phase', 'photo', 'replacement', 'photoReady', 'replacementReady', 'revised'];
  state.registrations ??= {};
  state.registrations[state.program] = Object.fromEntries(fields.map(name => [name, state[name]]));
  const registration = state.registrations[slug] || defaults;
  for (const name of fields) state[name] = registration[name];
  state.program = slug;
  save();
}

async function activate({ action, name, label }, motion, trigger) {
  const [type, destination, sub] = action;
  const visit = (route, settings) => navigate(route, { motion, trigger, ...settings });
  if (type === 'PROGRAM') {
    browsingProgram = destination;
    return visit('detail');
  }
  if (type === 'COPY') {
    const subject = label === 'Salin NIU' ? 'NIU' : 'Nomor virtual account';
    try {
      await navigator.clipboard.writeText(destination);
      if (!trigger.isConnected) return;
      trigger.toggleAttribute('data-motion', motion);
      trigger.setAttribute('data-copied', '');
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => trigger.removeAttribute('data-copied'), 1600);
      announce(subject + ' disalin.', motion);
    } catch {
      if (trigger.isConnected) announce(subject + ': ' + destination, motion);
    }
    return;
  }
  if (type === 'BACK') {
    if (isMenu(key) || isFilter(key)) return closeTemporaryPage(motion);
    if (history.state?.pmbPrevious) return history.back();
    return visit(isPublic(key) ? 'catalog' : ringkasan(), { replace: true });
  }
  if (sub === 'SCROLL_TO') {
    if (key === 'replace') return revealUpload(motion);
    const el = [...app.querySelectorAll('[data-figma-id]')].find(n => n.dataset.figmaId === destination);
    el?.scrollIntoView({ block: 'center', behavior: allowsMotion(motion) ? 'smooth' : 'instant' });
    return;
  }
  let next = byFrame.get(destination);
  if (!next) return;
  if (next === 'login' && (key === 'detail' || key === 'menu-detail')) chooseProgram(browsingProgram);
  if (isFilter(key)) {
    if (/Tutup filter/.test(name)) return closeTemporaryPage(motion);
    if (/Tampilkan hasil|Reset filter/.test(name)) return applyFilters(name, motion);
  }
  if (/Reset pencarian/.test(name)) deleteFilters();
  if (isCatalog(key) && isMenu(next)) next = 'menu-public';
  if (key === 'help' && next === 'menu-public') {
    next = { draft: 'menu-draft', bill: 'menu-pay', paid: 'menu-upload', revision: 'menu-revision' }[state.phase] || 'menu-sent';
  }
  if (isCatalog(key) && /Filter/.test(name)) next = key === 'catalog' ? 'filter' : 'filter-' + key;
  if (!isPublic(key) && /^(Ringkasan|Ringkasan pendaftaran)$/i.test(label)) next = ringkasan();
  const submittingForm = key === 'form' && name === 'Action / ' + createBillLabel;
  if (submittingForm && formSaved()) return visit(ringkasan());
  if (key === 'pay' && next === 'upload' && !['bill', 'draft', 'paid'].includes(state.phase)) return visit(ringkasan());
  const canSubmit = (key !== 'form' || submittingForm) && !(key === 'pay' && paymentConfirmed());
  const submission = canSubmit && submissions[key]?.next === next ? submissions[key] : undefined;
  if (submission?.fields && !validate(submission.fields)) return;
  if (submission && !await simulateSubmission(trigger, submission.pending, motion)) return;
  if (key === 'login' && next === 'form') {
    if (state.phase !== 'draft') next = ringkasan();
  }
  if (submittingForm) {
    state.phase = 'bill';
  }
  if (key === 'pay' && next === 'upload') {
    state.phase = 'paid';
  }
  if (key === 'upload' && next === 'review' && name !== 'Tinjau unggahan') return pick('photo', motion, trigger);
  if (key === 'replace' && next === 'review-revision') return pick('replacement', motion, trigger);
  if (key === 'review' && next === 'waiting') {
    state.photoReady = false;
    state.phase = 'waiting';
  }
  if (key === 'review-revision' && next === 'waiting') {
    state.replacementReady = false;
    state.revised = true;
    state.phase = 'waiting';
  }
  save();
  const keepScroll = isCatalog(key) && isCatalog(next) && !/Reset/.test(name);
  return visit(next, { keepScroll, notice: submission?.done });
}

async function runAction(el, motion = false) {
  if (!el || pendingSubmission || app.hasAttribute('data-navigating') || el.getAttribute('aria-disabled') === 'true') return;
  const entry = actions.get(el.dataset.action);
  if (!entry) return;
  try {
    await activate(entry, motion, el);
  } finally {
    if (pendingSubmission?.trigger === el) pendingSubmission.finish();
  }
}

app.addEventListener('click', event => {
  const el = event.target.closest('[data-action]');
  const native = event.target.closest('button, input, select, a');
  if (el && (!native || (native === el && native.tagName === 'BUTTON'))) runAction(el, event.detail > 0);
});
app.addEventListener('keydown', event => {
  if (!['Enter', ' '].includes(event.key) || !event.target.matches('[data-action]:not(a, button)')) return;
  event.preventDefault();
  if (!event.repeat) runAction(event.target);
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.defaultPrevented || (!isMenu(key) && !isFilter(key))) return;
  event.preventDefault();
  closeTemporaryPage(false);
});
window.addEventListener('popstate', event => {
  pendingSubmission?.finish();
  dismissNotice();
  clearTimeout(timer);
  touched.clear();
  uploadError = '';
  const resume = event.state?.pmbPosition;
  if (resume) {
    query = resume.query;
    Object.assign(filter, resume.filter);
    filterDraft = { ...resume.filterDraft };
  }
  key = resolvePath();
  render({ keepScroll: false, focusHeading: true, resume });
});
dims.addEventListener('change', () => { if (!pendingSubmission) render(); });
shortPortal.addEventListener('change', () => {
  if (!dims.matches && !isPublic(key) && !pendingSubmission) render();
});
key = resolvePath();
if (['revision', 'waiting', 'accepted', 'declined'].includes(key)) {
  state.phase = key;
  save();
}
render();
