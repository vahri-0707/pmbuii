import { draw, firstText, flatten } from './render.js';
import { closeChoices, icon, iconButton, passwordToggle, selectMenu } from './controls.js';
import { demoProgramSlugs, enrichProgramCards, faculties, levelNames, programs } from './programs.js';
import { demoStates, mountDemoControls } from './demo.js';
import { wirePaymentConfirmation, wirePortalNotifications, wireReviewEdit, showSubmittedDocuments } from './portal-controls.js';
import { defaultPaymentMethod, paymentMethod, wirePaymentChoices, wirePaymentInstructions } from './payment-methods.js';
import { allowsMotion, announce, dismissNotice, fetchJSON, finishPageLoad, setTaskStatus, showLoadError, startPageLoad } from './feedback.js';
import { appPathname, sitePath } from './site-path.js';
import { createDocumentPreview, documentKind, documentMedia, documentName, showPdfPreview, showReplacementPreview, showSubmittedDocument, submittedDocumentRoute, wireReadyDocuments } from './document-preview.js';

import { admittedProgram, applicantFrom, canRequestWithdrawal, demoOffer, loadRegistrations, nextRegistrationId, registrationCodes,
  registrationListLabel, registrationRecord, registrationSummaryRoute, validChoices,
  withdrawalListLabel, withdrawalPrograms } from './registrations.js';
import { showRegistrationList, showSidebarPrograms, wireProgramChoices } from './registration-controls.js';
import { addWithdrawalMenuItem, addWithdrawalToResult, showWithdrawal } from './withdrawal-controls.js';
import { mountMobileNavigation } from './mobile-navigation.js';

const routes = await fetchJSON(sitePath('/design/routes.json'));
const byKey = new Map(routes.map(row => [row[0], row]));
const byPath = new Map(routes.map(row => [row[1], row[0]]));
const byFrame = new Map(routes.flatMap(([key, , ...ids]) => ids.filter(Boolean).map(id => [id, key])));
const app = document.querySelector('#app');
const catalogStatus = document.querySelector('#catalog-status');
const restart = document.querySelector('#restart-demo');
const sessionKey = 'pmb-uii-demo';
const initialParams = new URLSearchParams(location.search);
const preview = demoStates.get(initialParams.get('demo'));
const demoSessionKey = id => `${sessionKey}:preview:${id}`;
const menuOrigins = {
  'menu-detail': 'detail', 'menu-form': 'form', 'menu-draft': 'draft', 'menu-pay': 'pay',
  'menu-upload': 'upload', 'menu-sent': 'waiting', 'menu-revision': 'revision', 'menu-withdrawals': 'withdrawals'
};
const scopedRoutes = new Set(['form', 'pay', 'upload', 'review', 'waiting', 'revision', 'replace', 'review-revision',
  'accepted', 'declined', 'letter', 'draft', 'bill', 'sent', 'withdrawal',
  ...Object.keys(menuOrigins).filter(menu => !['menu-detail', 'menu-withdrawals'].includes(menu))]);
const assets = new Map();
const defaults = {
  name: 'Nadia Ayu Pramesti', email: 'nadia.ayu@example.com', phone: '0812 3456 7890',
  school: 'SMA Negeri 1 Yogyakarta', niu: '26008420', phase: 'draft', program: 'informatika',
  paymentMethod: defaultPaymentMethod,
  photo: 'Foto_Nadia.jpg · 840 KB', replacement: 'SKL_Nadia_revisi.pdf · 2,1 MB'
};
const filterDefaults = { faculty: 'Semua fakultas', track: 'Semua jalur', wave: 'Semua gelombang', status: 'Semua status' };
function readSession(key) {
  try { return JSON.parse(sessionStorage.getItem(key)); }
  catch { return null; }
}

const saved = readSession(sessionKey) ?? {};
const previewSaved = preview ? readSession(demoSessionKey(preview.id)) : null;
const profile = previewSaved ?? saved;
const registrationPreview = preview && (scopedRoutes.has(preview.route) || ['registrations', 'withdrawals'].includes(preview.route));
const state = { ...applicantFrom(defaults), ...applicantFrom(profile),
  niu: profile.niu || defaults.niu, signedIn: Boolean(registrationPreview || profile.signedIn), pendingProgram: profile.pendingProgram };
const savedRecords = loadRegistrations(saved, defaults);
const previewStart = preview && !previewSaved ? prepareDemo(preview, savedRecords,
  initialParams.get('pendaftaran') ?? new URL(demoReturnPath(), location.origin).searchParams.get('pendaftaran')) : null;
const records = previewSaved ? loadRegistrations(previewSaved, defaults) : previewStart?.records ?? savedRecords;
const legacyPreview = previewSaved && !previewSaved.fullRegistrationSnapshot;
if (legacyPreview) {
  for (const [id, record] of Object.entries(savedRecords)) {
    if (!Object.hasOwn(records, id)) records[id] = record;
  }
}

function prepareDemo(spec, currentRecords, preferredId) {
  const records = { ...currentRecords };
  if (scopedRoutes.has(spec.route)) {
    const id = Object.hasOwn(records, preferredId) ? preferredId
      : Object.keys(records).at(-1) ?? nextRegistrationId(records);
    const existing = records[id];
    records[id] = registrationRecord(existing?.choices[0] || defaults.program, defaults, {
      choices: spec.patch.phase === 'draft' ? [defaults.program] : demoProgramSlugs,
      ...existing, ...spec.patch
    }, id);
    return { records, id };
  }
  if (Object.keys(records).length) return { records };
  if (spec.id === 'registrations') {
    records['842'] = registrationRecord(defaults.program, defaults, { phase: 'bill', choices: demoProgramSlugs }, '842');
    records['843'] = registrationRecord('teknik-industri', defaults, {
      phase: 'waiting', paymentMethod: 'qris', choices: ['teknik-industri', 'teknik-elektro', 'informatika']
    }, '843');
  } else if (spec.id === 'withdrawals') {
    records['842'] = registrationRecord(defaults.program, defaults, {
      phase: 'accepted', choices: demoProgramSlugs, admittedProgram: 'teknik-elektro'
    }, '842');
    records['843'] = registrationRecord('teknik-industri', defaults, {
      phase: 'accepted', choices: ['teknik-industri', 'teknik-elektro', 'informatika']
    }, '843');
    records['844'] = registrationRecord(defaults.program, defaults, { phase: 'waiting', choices: demoProgramSlugs }, '844');
  }
  return { records };
}
let registration = registrationRecord(Object.hasOwn(programs, saved.program) ? saved.program : defaults.program, defaults, preview?.patch);
const recordsForDisplay = () => Object.values(records).reverse();
const primaryProgram = () => registration.choices[0] || defaults.program;
const loginProgram = () => Object.hasOwn(programs, state.pendingProgram) ? state.pendingProgram : primaryProgram();
const filter = { ...filterDefaults };
let filterDraft = { ...filter };
const fields = { password: 'demoPMB123', confirm: 'demoPMB123' };
const touched = new Set();
let query = '';
let key = 'catalog';
let screenKey = '';
let visiblePath;
let browsingProgram = primaryProgram();
let displayedPrograms = [];
const filterCatalogs = {
  filter: 'catalog', 'filter-s1': 's1', 'filter-s2': 's2', 'filter-s3': 's3',
  'portal-filter': 'portal-catalog', 'portal-filter-s1': 'portal-s1',
  'portal-filter-s2': 'portal-s2', 'portal-filter-s3': 'portal-s3'
};
let uploadError = '';
let uploadDocument = 'photo';
const uploadPreviews = new Map();
let generation = 0;
let timer;
let copyTimer;
let pendingSubmission;
let actions = new Map();
let menuPreview = false;
let openMenuOnRender = false;

const normalize = value => value.normalize('NFKD').toLowerCase().trim();
const portalLevels = { 'portal-catalog': 'catalog', 'portal-s1': 's1', 'portal-s2': 's2', 'portal-s3': 's3' };
const isPortalCatalog = value => Object.hasOwn(portalLevels, value);
const catalogLevel = value => portalLevels[value] ?? value;
const isCatalog = value => ['catalog', 's1', 's2', 's3'].includes(catalogLevel(value));
const isPortalProgram = value => isPortalCatalog(value) || value === 'portal-detail';
const isBrowsingAccount = value => value.endsWith('-browse');
const accountStep = value => value.replace(/-browse$/, '');
const isFilter = value => Object.hasOwn(filterCatalogs, value);
const isPortalFilter = value => isFilter(value) && isPortalCatalog(filterCatalogs[value]);
const filterRoute = catalog => {
  const level = catalogLevel(catalog);
  return (isPortalCatalog(catalog) ? 'portal-filter' : 'filter') + (level === 'catalog' ? '' : '-' + level);
};
const isMenu = value => value.startsWith('menu-');
const isAccount = value => ['login', 'create', 'niu'].includes(accountStep(value));
const isSubmittedDocument = value => value.startsWith('sent-');
const verificationSummaries = new Set(['waiting', 'revision', 'accepted', 'declined']);
const reviewRoutes = ['replace', 'review-revision', 'letter'];
const isSubmittedView = value => verificationSummaries.has(value) || value === 'sent' || isSubmittedDocument(value);
const isVerificationSummary = value => isSubmittedView(value) || reviewRoutes.includes(value);
const isInitialUpload = value => value === 'upload' || value === 'review';
const isWithdrawal = value => value === 'withdrawals' || value === 'withdrawal';
const usesSummaryNavigation = value => value === 'form' || isInitialUpload(value) || isVerificationSummary(value);
const uploadSummaryLabel = 'Kembali ke detail pendaftaran';
const verificationSummary = value => {
  if (value === 'replace' || value === 'review-revision') return 'revision';
  if (value === 'letter') return 'accepted';
  return verificationSummaries.has(registration.phase) ? registration.phase : 'waiting';
};
const isPublic = value => (isCatalog(value) && !isPortalCatalog(value)) || isAccount(value) ||
  ['detail', 'public-help', 'menu-public', 'menu-detail'].includes(value) || (isFilter(value) && !isPortalFilter(value));
const isScopedRoute = value => scopedRoutes.has(value) || isSubmittedDocument(value);
const lists = new Set(['registrations', 'invoices', 'withdrawals']);
const isRegistrationMenuItem = (name, group) =>
  (group === 'Desktop / Sidebar' && name.startsWith('Navigasi / Ringkasan /')) ||
  (group === 'Pendaftaran / grup' && ['Ringkasan', 'Ringkasan pendaftaran'].includes(name));
const save = (scenario = preview, currentRecords = records) => {
  const storageKey = scenario ? demoSessionKey(scenario.id) : sessionKey;
  try { sessionStorage.setItem(storageKey, JSON.stringify({
    ...state, registrationVersion: 1, registrations: currentRecords,
    ...(scenario && { fullRegistrationSnapshot: true })
  })); }
  catch { /* Continue with the current in-memory registration. */ }
};
const ringkasan = () => registrationSummaryRoute(registration.phase) || 'draft';
const paymentConfirmed = () => registration.phase === 'paid' || verificationSummaries.has(registration.phase);
const paymentNextLabel = () => registration.phase === 'paid' ? 'Lanjut unggah berkas' : 'Lihat status pendaftaran';
const formSaved = () => registration.phase === 'bill' || paymentConfirmed();
const needsProgram = () => state.signedIn && !registration.id && !Object.keys(records).length && !formSaved();
function availableRoute(route) {
  if (route === 'withdrawal' && (!registration.id || (!registration.withdrawal && !canRequestWithdrawal(registration)))) return 'withdrawals';
  if (!registration.id) return needsProgram() && ['form', 'pay', 'bill'].includes(route) ? 'portal-catalog' : route;
  if (verificationSummaries.has(route) || route === 'draft' || route === 'bill') return ringkasan();
  if (route === 'pay' && registration.phase === 'draft') return 'form';
  if (isInitialUpload(route) && registration.phase !== 'paid') return ringkasan();
  if ((route === 'replace' || route === 'review-revision') && registration.phase !== 'revision') return ringkasan();
  if (isSubmittedView(route) && !verificationSummaries.has(registration.phase)) return ringkasan();
  if (route === 'letter' && registration.phase !== 'accepted') return ringkasan();
  return route;
}
const viewingSavedForm = () => key === 'form' && formSaved();
const createBillLabel = 'Buat formulir dan tagihan';
const returnToSummaryLabel = 'Kembali ke ringkasan';
const backToProgram = 'Action / Kembali ke detail program';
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
  if (route === 'detail' || route === 'portal-detail') {
    const prefix = route === 'portal-detail' ? '/portal' : '';
    return sitePath(prefix + '/program-studi/' + browsingProgram);
  }
  return sitePath(byKey.get(route)[1]);
}

function routeHref(route, record = registration) {
  const params = new URLSearchParams();
  if (preview) {
    params.set('demo', preview.id);
    params.set('kembali', demoReturnPath());
  }
  if (record.id && isScopedRoute(route)) params.set('pendaftaran', record.id);
  return routePath(route) + (params.size ? '?' + params : '');
}

function portalLink(route, actionId, entries, record) {
  const link = document.createElement('a');
  link.href = routeHref(route, record);
  link.dataset.slot = 'link';
  link.dataset.action = actionId;
  entries.set(actionId, { action: record ? ['REGISTRATION', route, record.id] : ['ROUTE', route] });
  return link;
}

mountDemoControls({
  active: preview,
  onSelect(spec) {
    const scenario = prepareDemo(spec, records, registration.id);
    save(spec, scenario.records);
    const params = new URLSearchParams({
      demo: spec.id,
      kembali: preview ? demoReturnPath() : location.pathname + location.search
    });
    if (scenario.id) params.set('pendaftaran', scenario.id);
    const target = routePath(spec.route) + '?' + params;
    if (preview) location.replace(target);
    else location.assign(target);
  },
  onExit() { location.replace(demoReturnPath()); }
});

restart.prepend(icon('restart'));
restart.addEventListener('click', () => {
  try {
    sessionStorage.removeItem(sessionKey);
    for (const id of demoStates.keys()) sessionStorage.removeItem(demoSessionKey(id));
  }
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
  const requested = byPath.get(path) || 'catalog';
  menuPreview = isMenu(requested);
  openMenuOnRender = menuPreview;
  const route = menuPreview ? menuOrigins[requested] ?? 'catalog' : requested;
  const urlRecordId = new URLSearchParams(location.search).get('pendaftaran');
  const recordId = urlRecordId ?? (isScopedRoute(route) ? previewStart?.id : null);
  const previousRecord = registration;
  if (recordId && Object.hasOwn(records, recordId)) registration = records[recordId];
  else if (registration.id) registration = registrationRecord(primaryProgram(), defaults, preview?.patch);
  if (previousRecord !== registration) uploadDocument = 'photo';

  const detail = path.match(/^(\/portal)?\/program-studi\/([a-z-]+)$/);
  if (detail && Object.hasOwn(programs, detail[2])) {
    browsingProgram = detail[2];
    return detail[1] ? 'portal-detail' : 'detail';
  }
  if (path === '/portal') {
    const phase = statusFromURL();
    if (!phase) return 'registrations';
    if (!registration.id) registration.phase = phase;
    return ringkasan();
  }
  if (route === 'withdrawal' && !registration.id) {
    history.replaceState(history.state, '', routeHref('withdrawals'));
    return 'withdrawals';
  }
  if (!recordId && isScopedRoute(route) && Object.keys(records).length === 1) {
    [registration] = Object.values(records);
    uploadDocument = 'photo';
    const available = availableRoute(route);
    if (!menuPreview) history.replaceState(history.state, '', routeHref(available));
    return available;
  }
  if (!registration.id && isScopedRoute(route) && (recordId || Object.keys(records).length)) {
    const list = route === 'pay' ? 'invoices' : 'registrations';
    history.replaceState(history.state, '', routeHref(list));
    return list;
  }
  if (!registration.id && verificationSummaries.has(route)) registration.phase = route;
  else if (!registration.id && !preview && isVerificationSummary(route)) registration.phase = verificationSummary(route);
  const available = availableRoute(route);
  if (!menuPreview && (available !== route || (recordId && !urlRecordId))) {
    history.replaceState(history.state, '', routeHref(available));
  }
  return available;
}

function thumbnailId(routeKey) {
  if (isSubmittedDocument(routeKey)) routeKey = 'sent';
  const compact = menuPreview || dims.matches || (!isPublic(routeKey) && shortPortal.matches);
  const source = routeKey === 'portal-detail' ? 'detail'
    : routeKey === 'menu-withdrawals' ? 'menu-draft'
      : lists.has(routeKey) || routeKey === 'withdrawal' ? 'draft'
        : isPortalFilter(routeKey) ? routeKey.slice('portal-'.length) : accountStep(catalogLevel(routeKey));
  const [, , desktop, mobile] = byKey.get(source) || byKey.get('catalog');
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

async function getPublicHelpFrame() {
  const [help, detail] = await Promise.all([getFrame(thumbnailId('public-help')), getFrame(thumbnailId('detail'))]);
  const [header, , footer] = detail[5];
  const content = help[5].find(node => node[1] === 'Main content');
  const frame = [...help];
  frame[5] = [header, content, footer];
  return frame;
}

function matchingPrograms(choices = filter, level = key) {
  const degree = catalogLevel(filterCatalogs[level] ?? level);
  const term = normalize(query);
  return Object.entries(programs).filter(([, program]) =>
    (degree === 'catalog' || degree === 'filter' || degree === program.level.toLowerCase()) &&
    (choices.faculty === filterDefaults.faculty || choices.faculty === program.faculty) &&
    (choices.status === filterDefaults.status || choices.status === (program.demoAdmission ? 'Demo dibuka' : 'Informasi resmi')) &&
    (choices.track === filterDefaults.track || (program.demoAdmission && choices.track === demoOffer.track)) &&
    (choices.wave === filterDefaults.wave || (program.demoAdmission && choices.wave === demoOffer.wave)) &&
    normalize(`${program.name} ${program.faculty} ${program.level}`).includes(term)
  ).map(([slug]) => slug);
}

function resultKey() {
  if (!isCatalog(key)) return key;
  const frame = matchingPrograms().length ? 'catalog' : 's3';
  return isPortalCatalog(key) ? 'portal-' + frame : frame;
}

function portalShell(stage, entries) {
  stage.classList.add('portal-stage');
  const avatar = stage.querySelector('header [data-layer="Avatar"]');
  if (avatar) {
    avatar.replaceChildren(icon('user'));
    avatar.setAttribute('role', 'img');
    avatar.setAttribute('aria-label', 'Akun pendaftar');
  }
  const scroll = document.createElement('section');
  scroll.className = 'portal-scroll';
  scroll.setAttribute('aria-label', 'Konten portal pendaftar');
  scroll.tabIndex = 0;
  const workspace = [...stage.children].find(el => el.dataset.layer === 'Workspace');
  if (workspace) {
    workspace.classList.add('portal-workspace');
    const header = stage.querySelector(':scope > header');
    const branding = header?.querySelector(':scope > [data-layer="Identitas UII"]');
    const sidebar = [...workspace.children].find(el => el.dataset.layer === 'Desktop / Sidebar');
    if (sidebar) {
      sidebar.dataset.slot = 'sidebar';
      sidebar.setAttribute('role', 'navigation');
      sidebar.setAttribute('aria-label', 'Menu portal pendaftar');
      sidebar.classList.add('portal-sidebar');
      const links = sidebar.querySelectorAll(':scope > [data-layer^="Navigasi /"]');
      for (const link of links) link.dataset.slot = 'sidebar-menu-button';
      if (isPortalProgram(key) || key === 'invoices' || isWithdrawal(key)) {
        sidebar.querySelector('[data-layer*=" / Aktif / "]')?.classList.add('inactive-summary-link');
      }
      const summary = usesSummaryNavigation(key);
      const active = isPortalProgram(key) ? '[data-layer^="Navigasi / Program studi /"]'
        : key === 'invoices' ? '[data-layer^="Navigasi / Pembayaran /"]'
        : summary ? '[data-layer^="Navigasi / Ringkasan /"]' : '[data-layer*=" / Aktif / "]';
      if (!isWithdrawal(key)) {
        sidebar.querySelector(active)?.setAttribute('aria-current', summary && !verificationSummaries.has(key) ? 'location' : 'page');
      }
      addWithdrawalMenuItem(sidebar, sidebar.querySelector(':scope > [data-layer="Informasi / label"]'),
        key === 'withdrawals' ? 'page' : key === 'withdrawal' ? 'location' : null, entries);
      const program = document.createElement('div');
      program.className = 'portal-program';
      const label = document.createElement('span');
      label.dataset.slot = 'overline';
      label.textContent = registration.id && isScopedRoute(key) ? registrationCodes(registration).registration : 'Program pilihan';
      const choices = document.createElement('div');
      choices.className = 'portal-program-choices';
      if (!isScopedRoute(key) && Object.keys(records).length) {
        label.textContent = 'Pendaftaran';
        const name = document.createElement('strong');
        name.textContent = Object.keys(records).length + ' formulir';
        choices.append(name);
      } else {
        showSidebarPrograms(choices, lists.has(key) || needsProgram() ? [] : registration.choices);
      }
      program.append(label, choices);
      sidebar.prepend(program);
      if (branding) {
        branding.classList.add('portal-brand');
        branding.setAttribute('role', 'img');
        branding.setAttribute('aria-label', 'Universitas Islam Indonesia');
        sidebar.prepend(branding);
      }
    }
    stage.querySelector(':scope > footer')?.remove();
    for (const child of [...workspace.children]) {
      if (child !== sidebar) scroll.append(child);
    }
    const inset = document.createElement('div');
    inset.className = 'portal-inset';
    inset.dataset.slot = 'sidebar-inset';
    if (header) {
      header.classList.add('portal-toolbar');
      inset.append(header);
    }
    inset.append(scroll);
    workspace.append(inset);
  } else {
    for (const child of [...stage.children]) {
      if (child.tagName !== 'HEADER') scroll.append(child);
    }
    stage.append(scroll);
  }
}

function showPortalBreadcrumb(stage, { parentRoute, parentLabel, name }, entries) {
  const header = stage.querySelector('.portal-toolbar, :scope > header');
  if (!header) return;
  const trail = document.createElement('nav');
  trail.className = 'verification-breadcrumb';
  trail.setAttribute('aria-label', 'Jejak navigasi');
  trail.innerHTML = `
    <ol>
      <li class="verification-breadcrumb-root">Ruang pendaftar</li>
      <li class="verification-breadcrumb-parent"></li>
      <li aria-current="page"></li>
    </ol>
  `;
  const parent = portalLink(parentRoute, 'verification-breadcrumb', entries);
  parent.textContent = parentLabel;
  trail.querySelector('.verification-breadcrumb-parent').append(parent);
  trail.querySelector('[aria-current="page"]').textContent = name;
  const original = header.querySelector('[data-layer="Breadcrumb header"]');
  if (original) original.replaceWith(trail);
  else header.append(trail);
  stage.querySelector('.portal-scroll > :is([data-layer="Main content"], [data-layer="Main"]) > [data-layer="Breadcrumb"]')?.remove();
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
  next = availableRoute(next);
  if (!byKey.has(next)) return;
  const previous = key;
  const path = routeHref(next);
  const currentPath = location.pathname + location.search;
  const temporary = isMenu(next) || isFilter(next);
  const wasTemporary = menuPreview || isMenu(previous) || isFilter(previous);
  const replaceEntry = replace || (isFilter(previous) && isFilter(next)) || (wasTemporary && !temporary);
  if (currentPath !== path && !replaceEntry) {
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
  menuPreview = false;
  openMenuOnRender = false;
  if (currentPath !== path) {
    const hasPrevious = !replaceEntry || !!history.state?.pmbPrevious;
    history[replaceEntry ? 'replaceState' : 'pushState']({
      pmbPrevious: hasPrevious,
      pmbPreviousRoute: replaceEntry ? history.state?.pmbPreviousRoute : previous
    }, '', path);
  }
  return render({ motion, keepScroll, focusHeading: !keepScroll, notice });
}

function closeTemporaryPage(motion) {
  if (history.state?.pmbPrevious) return history.back();
  return navigate(menuOrigins[key] || filterCatalogs[key] || 'catalog', { replace: true, motion });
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
  faculty: [filterDefaults.faculty, ...faculties],
  track: ['Semua jalur', 'PBT', 'CBT', 'PSB'],
  wave: ['Semua gelombang', 'Gelombang 1', 'Gelombang 2', 'Gelombang 3'],
  status: [filterDefaults.status, 'Demo dibuka', 'Informasi resmi']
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
  if (!['login', 'create', 'form'].includes(accountStep(key)) && !isCatalog(key)) return null;
  const label = container?.[5]?.find(c => c[2] === 'TEXT')?.[4].t;
  const name = fieldNames[label];
  if (!name) return null;
  return { name, label };
}

function input(field) {
  const { name, label } = field;
  const el = document.createElement('input');
  el.className = 'edit';
  el.dataset.slot = 'input';
  el.setAttribute('aria-label', label);
  el.dataset.field = name;
  el.autocomplete = {
    name: 'name', email: 'email', phone: 'tel',
    password: accountStep(key) === 'login' ? 'current-password' : 'new-password', confirm: 'new-password'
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
    const applicant = key === 'form' ? registration.applicant : state;
    el.value = (key === 'form' ? applicant[name] ?? state[name] : state[name]) ?? fields[name] ?? '';
    if (viewingSavedForm()) {
      el.readOnly = true;
      return el;
    }
    if (name === 'niu') el.inputMode = 'numeric';
    el.enterKeyHint = 'go';
    el.required = true;
    el.addEventListener('input', () => {
      if (name in fields) fields[name] = el.value;
      else { applicant[name] = el.value; save(); }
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
      const pattern = { login: /^Masuk(?: dan isi formulir)?$/, create: /Buat NIU/, form: /Buat formulir dan tagihan/ }[accountStep(key)];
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
  if (name === 'password' && accountStep(key) === 'create' && value.length < 8) return 'Kata sandi minimal 8 karakter.';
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
  el.closest('[data-slot="field"]')?.toggleAttribute('data-invalid', !!message);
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
    field.dataset.slot = 'field';
    el.id = 'pmb-input-' + name;
    const label = field.firstElementChild;
    if (label !== control) {
      label.id = 'pmb-label-' + name;
      label.dataset.slot = 'field-label';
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
      control.append(passwordToggle(el, accessibleName));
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

function groupFilterHeading(stage) {
  const heading = stage.querySelector('[data-layer="Filter heading"]');
  const title = heading?.querySelector('h1');
  const description = heading?.nextElementSibling;
  if (!title || !description?.classList.contains('text')) return;
  const copy = document.createElement('div');
  copy.className = 'card-heading-copy';
  title.before(copy);
  copy.append(title, description);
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
  if ((key === 'public-help' || key === 'help') && value.startsWith('Buka notifikasi revisi di ringkasan.')) {
    return value.replace('di ringkasan.', `di ${registrationListLabel}.`);
  }
  if (isRegistrationMenuItem(parents[0]?.[1], parents[1]?.[1]) && /^Ringkasan( pendaftaran)?$/.test(value)) return registrationListLabel;
  if (key === 'waiting' && registration.revised && value === 'Menunggu verifikasi') return 'Menunggu verifikasi ulang';
  if (lists.has(key) && parents[0]?.[1] === 'Breadcrumb header' && value === 'Ringkasan pendaftaran') {
    return key === 'withdrawals' ? withdrawalListLabel : key === 'invoices' ? 'Pembayaran' : registrationListLabel;
  }
  if (key === 'form' && value === '2. Metode pembayaran') return '3. Metode pembayaran';
  if (key === 'menu-upload' && value === 'Kembali ke pendaftaran') return uploadSummaryLabel;
  if ((verificationSummaries.has(key) || key === 'draft' || key === 'bill') &&
      parents[0]?.[1] === 'Breadcrumb header' && node[1] === 'Ringkasan pendaftaran') return registrationListLabel;
  if (parents[0]?.[1] === 'Search result heading' && /^\d.*(?:program studi|contoh)$/.test(value)) {
    return displayedPrograms.length + ' program studi';
  }
  if (isCatalog(key) && value === 'Coba kata kunci lain atau hapus sebagian filter.' && query.trim()) {
    return `Tidak ada hasil untuk “${query.trim().slice(0, 64)}”. Coba kata kunci lain atau reset pencarian.`;
  }
  if (isBrowsingAccount(key)) {
    if (value === 'Masuk dan isi formulir') return 'Masuk';
    if (value === 'Masuk untuk mengisi formulir program pilihanmu.') {
      return 'Masuk untuk memilih program studi dan membeli formulir di ruang pendaftar.';
    }
  }
  if (isPortalProgram(key) && parents[0]?.[1] === 'Breadcrumb header' && value === 'Ringkasan pendaftaran') {
    return 'Program studi';
  }
  if (isPortalCatalog(key) && parents[0]?.[1] === 'Hero' && value.replace(/\s+/g, ' ') === 'Penerimaan Mahasiswa Baru') {
    return 'Program studi';
  }
  if (isCatalog(key) && value === 'Gelombang 2 dibuka') return 'Simulasi Gelombang 2';
  if (key === 'detail' || key === 'portal-detail') {
    if (key === 'portal-detail' && /Masuk dengan NIU atau buat akun/.test(value)) {
      return 'Lengkapi formulir untuk membuat tagihan.';
    }
    const program = programs[browsingProgram];
    const detailCopy = {
      [programs.informatika.overview]: program.overview,
      'Fakultas Teknologi Industri': program.faculty,
      'Sarjana · S1': `${levelNames[program.level]} · ${program.level}`,
      'Sarjana (S1)': `${levelNames[program.level]} (${program.level})`,
      'Akreditasi Unggul': `Akreditasi ${program.accreditation}`,
      'Reguler': browsingProgram === 'informatika-pjj' ? 'Pembelajaran jarak jauh' : 'Reguler',
      'Pendaftaran dibuka': 'Pendaftaran demo dibuka',
      'Periode pendaftaran': 'Periode simulasi'
    };
    if (Object.hasOwn(detailCopy, value)) return detailCopy[value];
    value = value.replaceAll('Informatika', program.name);
  } else if ((key === 'accepted' && value.startsWith('Kamu dinyatakan diterima')) || key === 'letter') {
    value = value.replaceAll('Informatika', admittedProgram(registration)?.name ?? programs[primaryProgram()].name);
  } else if ((!isPublic(key) && !isCatalog(key)) || isAccount(key)) {
    value = value.replaceAll('Informatika', programs[isAccount(key) ? loginProgram() : primaryProgram()].name);
  }
  if (key === 'upload' && registration.photoReady) {
    if (value === '3 dari 4 siap') return '4 dari 4 siap';
    if (value === 'Belum diunggah') return 'Siap dikirim';
    if (value === 'JPG / PNG · Maks. 5 MB' && parents[0]?.[1] === 'Document identity') return registration.photo;
  }
  if (parents[0]?.[1] === 'Input control') {
    const choice = selectFor(parents[1] || []);
    if (choice) return choice.value;
  }
  const applicant = registration.id || key === 'form' ? registration.applicant : state;
  if (value.includes(defaults.name)) value = value.replaceAll(defaults.name, applicant.name || defaults.name);
  const codes = registrationCodes(registration);
  value = value.replaceAll('PMB-2026-00842', codes.registration)
    .replaceAll('INV-2026-00842', codes.invoice)
    .replaceAll('900 2026 00842', codes.account);
  if (registration.choices.filter(Boolean).length > 1 &&
      ['Jenjang & program studi', 'Program pilihan'].includes(parents[0]?.[1]) && value.startsWith('S1 · ')) {
    value = registration.choices.filter(Boolean).map(slug => programs[slug].name).join(' · ');
  }
  if (value.includes(defaults.email)) value = value.replaceAll(defaults.email, applicant.email || defaults.email);
  if (value.includes(defaults.school)) value = value.replaceAll(defaults.school, applicant.school || defaults.school);
  if (value.includes(defaults.niu)) value = value.replaceAll(defaults.niu, state.niu || defaults.niu);
  if (value.includes(defaults.photo)) return value.replaceAll(defaults.photo, registration.photo);
  if (value.includes(defaults.replacement)) return value.replaceAll(defaults.replacement, registration.replacement);
  if (isSubmittedView(key) && registration.revised && value.startsWith('SKL_Nadia.pdf')) return registration.replacement;
  if (parents[0]?.[1] === 'Document identity' && node[1].startsWith('dokumen.pdf')) {
    const name = firstText(parents[0]);
    const kind = name === 'Berkas sebelumnya' ? 'graduation' : documentKind(name);
    return registration.documentFiles?.[kind] ?? value;
  }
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
  if (key === 'bill' && registration.phase === 'paid') {
    const paid = {
      'Formulir sudah dibuat. Selesaikan pembayaran sebelum mengunggah berkas.': 'Pembayaran sudah dikonfirmasi. Lanjutkan dengan mengunggah berkas.',
      'Menunggu pembayaran': 'Pembayaran lunas',
      'Belum dibayar': 'Sudah dibayar',
      'Tagihan formulir sudah tersedia. Dokumen bisa diunggah setelah pembayaran dikonfirmasi.': 'Formulir sudah lunas. Lengkapi berkas sebelum mengirim pendaftaran.',
      'Lihat tagihan': paymentNextLabel(),
      'Tagihan formulir dibuat': 'Pembayaran formulir berhasil'
    };
    return paid[value] || value;
  }
  return value;
}

function actionFor(node, parents) {
  const [, name, , , data] = node;
  if (key === 'public-help' && ['Panduan', 'Pusat bantuan'].includes(name)) return null;
  if (name === 'Action / Daftar sekarang') return ['ROUTE', state.signedIn ? 'portal-catalog' : 'login-browse'];
  if (name === 'Daftar sekarang') return null;
  if (key === 'login' && name === backToProgram) return ['PROGRAM', loginProgram()];
  if (isCatalog(key) && name === 'Action / Filter') return ['ROUTE', filterRoute(key)];
  if (isPortalCatalog(key) && name === 'Action / Reset pencarian') return ['ROUTE', 'portal-catalog'];
  if (key === 'portal-detail' && name === 'Action / Pilih & beli formulir') return ['PURCHASE', browsingProgram];
  if (data.program) return ['PROGRAM', data.program];
  if ((isCatalog(key) || isFilter(key)) && name.startsWith('Badge /') && ['Active filters', 'Pilihan jenjang'].includes(parents[0]?.[1])) {
    const level = { Semua: 'catalog', S1: 's1', S2: 's2', S3: 's3' }[firstText(node)];
    if (level) {
      const target = isPortalCatalog(key) || isPortalFilter(key) ? 'portal-' + level : level;
      return ['ROUTE', isFilter(key) ? filterRoute(target) : target];
    }
  }
  if (/^Icon \/ copy/.test(name)) return ['COPY', registrationCodes(registration).account.replaceAll(' ', '')];
  const group = parents[0]?.[1];
  if (!isPublic(key) && ((group === 'Desktop / Sidebar' && name.startsWith('Navigasi / Program studi /')) ||
      (group === 'Informasi / grup' && name === 'Program studi'))) {
    return ['ROUTE', 'portal-catalog'];
  }
  if (isRegistrationMenuItem(name, group)) return ['ROUTE', 'registrations'];
  if (group === 'Desktop / Sidebar' || group === 'Pendaftaran / grup') {
    if (name === 'Pembayaran' || name.startsWith('Navigasi / Pembayaran /')) {
      return ['ROUTE', 'invoices'];
    }
    if (key === 'menu-upload' && name === 'Kembali ke pendaftaran') return ['ROUTE', 'bill'];
    if ((key === 'form' || key === 'menu-form') && formSaved() &&
      (name === 'Pembayaran' || name.startsWith('Navigasi / Pembayaran /'))) {
      return ['NODE', byKey.get('pay')[2], 'NAVIGATE'];
    }
  }
  if (!data.a?.length) return null;
  if (key === 'revision' && (name === 'Registration status' || name === 'Next action' && group === 'Registration status')) return null;
  if (key === 'bill' && registration.phase === 'paid' && name === 'Action / Lihat tagihan') {
    return ['NODE', '14001:1300', 'NAVIGATE'];
  }
  if (key === 'pay' && paymentConfirmed() && name === 'Action / Cek status pembayaran') {
    return ['NODE', byKey.get(registration.phase === 'paid' ? 'upload' : ringkasan())[2], 'NAVIGATE'];
  }
  const first = data.a[0];
  if (first?.[0] === 'NODE' && !first[2]?.includes('SCROLL') && !byFrame.has(first[1])) return null;
  return first;
}

function actionLabel(node, parents) {
  const t = firstText(node);
  if (isRegistrationMenuItem(node[1], parents[0]?.[1])) return registrationListLabel;
  if (key === 'login-browse' && t === 'Masuk dan isi formulir') return 'Masuk';
  if (key === 'menu-upload' && node[1] === 'Kembali ke pendaftaran') return uploadSummaryLabel;
  if (viewingSavedForm() && t === createBillLabel) return returnToSummaryLabel;
  if (key === 'pay' && paymentConfirmed() && t === 'Cek status pembayaran') return paymentNextLabel();
  if (key === 'bill' && registration.phase === 'paid' && t === 'Lihat tagihan') return paymentNextLabel();
  if (node[4].program) {
    const program = programs[node[4].program];
    return program.level === 'S1' ? program.name : `${program.name} · ${program.level}`;
  }
  if (/^Action \/ /.test(node[1]) && t) return t;
  if (/^Icon \/ copy/.test(node[1])) return 'Salin nomor virtual account';
  if (/^(Dokumen \/ Belum diunggah)/.test(node[1])) return 'Unggah pas foto terbaru';
  return t || node[1];
}

function activeTabs(stage, frameKey) {
  if (!isCatalog(key)) return;
  const tabs = stage.querySelector('[data-layer="Active filters"]');
  if (!tabs) return;
  const level = catalogLevel(key);
  const active = level === 'catalog' ? 'Semua' : level.toUpperCase();
  for (const child of tabs.querySelectorAll('[data-action]')) {
    const t = child.innerText.trim();
    if (!['Semua', 'S1', 'S2', 'S3'].includes(t)) continue;
    if (child.hasAttribute('data-action')) child.setAttribute('aria-pressed', String(t === active));
    if (key === frameKey) continue;
    child.dataset.variant = t === active ? 'default' : 'secondary';
  }
}

const progressSteps = { draft: 2, bill: 2, pay: 2, upload: 3, review: 3, revision: 3, 'review-revision': 3, waiting: 4 };

function updateProgress(stage, previousKey, next, motion) {
  const steps = stage.querySelector('[data-layer="Registration progress"] > [data-layer="Steps"]');
  if (!steps) return;
  const paidSummary = next === 'bill' && registration.phase === 'paid';
  const active = paidSummary ? progressSteps.upload : progressSteps[next];
  const before = progressSteps[previousKey];
  steps.setAttribute('role', 'list');
  steps.setAttribute('aria-label', 'Tahap pendaftaran');
  for (const item of steps.querySelectorAll(':scope > [data-layer^="Step "]')) {
    const index = Number(item.dataset.layer.slice(5));
    item.setAttribute('role', 'listitem');
    item.querySelector('[data-layer="Step marker"]')?.setAttribute('aria-hidden', 'true');
    if (index === active) {
      item.setAttribute('aria-current', 'step');
      item.toggleAttribute('data-paid-step', paidSummary);
    }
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
  const badges = stage.querySelectorAll('[data-layer="Active filters"] > [data-slot="badge"]');
  if (badges.length) {
    const level = catalogLevel(key);
    badges[0].querySelector('.copy').textContent = level === 'catalog' ? 'Semua jenjang' : level.toUpperCase();
    if (filter.wave === filterDefaults.wave) badges[1]?.remove();
    else if (badges[1]) badges[1].querySelector('.copy').textContent = filter.wave;
  }
  updateFilterIndicator(stage);
  const heading = stage.querySelector('[data-layer="Search result heading"]');
  if (heading && ![...heading.children].some(el => /^\d+ program studi$/.test(el.textContent))) {
    const total = document.createElement('span');
    total.className = 'catalog-total';
    total.textContent = displayedPrograms.length + ' program studi';
    heading.append(total);
  }
}

function updateFilterIndicator(stage, count = Number(catalogLevel(key) !== 'catalog') +
  Object.keys(filter).filter(name => filter[name] !== filterDefaults[name]).length) {
  const button = stage.querySelector('[data-layer="Action / Filter"]');
  if (!button) return;
  button.querySelector('.filter-count')?.remove();
  button.removeAttribute('aria-description');
  if (!count) return;
  const badge = document.createElement('span');
  badge.className = 'filter-count';
  badge.textContent = count;
  badge.setAttribute('aria-hidden', 'true');
  button.setAttribute('aria-description', count + ' filter aktif');
  button.append(badge);
}

function mobileNavigation(stage, portal, entries) {
  const summary = key === 'registrations' || ['draft', 'bill'].includes(key) || usesSummaryNavigation(key);
  const payment = ['invoices', 'pay'].includes(key);
  const current = (route, related = false) => key === route ? 'page' : related ? 'location' : null;
  const groups = portal ? [
    { label: 'Pendaftaran', items: [
      { route: 'registrations', label: registrationListLabel, icon: 'home', current: current('registrations', summary) },
      { route: 'invoices', label: 'Pembayaran', icon: 'wallet', current: current('invoices', payment) },
      { route: 'withdrawals', label: withdrawalListLabel, icon: 'squareX', current: current('withdrawals', isWithdrawal(key)) }
    ] },
    { label: 'Informasi', items: [
      { route: 'portal-catalog', label: 'Program studi', icon: 'graduationCap', current: current('portal-catalog', isPortalProgram(key) || isPortalFilter(key)) }
    ] }
  ] : [{ items: [
    { route: 'catalog', label: 'Program studi', icon: 'graduationCap', current: current('catalog', isCatalog(key) || key === 'detail') },
    { href: 'https://pmb.uii.ac.id/jadwal/', label: 'Jalur & jadwal', icon: 'calendar' }
  ] }];
  const footer = [
    { route: portal ? 'help' : 'public-help', label: 'Pusat bantuan', icon: 'help',
      current: ['help', 'public-help'].includes(key) ? 'page' : null }
  ];
  if (!portal) footer.unshift({
    route: state.signedIn ? 'portal-catalog' : 'login-browse', label: 'Daftar sekarang', icon: 'arrowRight', primary: true
  });
  const oldTrigger = stage.querySelector('[data-layer="Buka navigasi"]');
  entries.delete(oldTrigger?.dataset.action);
  return mountMobileNavigation(stage, {
    label: portal ? 'Menu portal pendaftar' : 'Menu utama PMB',
    groups, footer,
    linkFor: route => portalLink(route, 'mobile-nav-' + route, entries),
    canOpen: () => !pendingSubmission && !app.hasAttribute('data-navigating')
  });
}

function revealUpload(motion) {
  const attach = app.querySelector('.upload-choose');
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

function portalProgramContent(stage, contentStage) {
  const catalog = isPortalCatalog(key);
  const content = contentStage.querySelector(catalog ? '[data-layer="Program discovery"]' : '[data-layer="Main"]');
  const container = stage.querySelector(':scope > [data-layer="Workspace"]') ?? stage;
  container.querySelector(':scope > :is([data-layer="Main content"], [data-layer="Main"])').replaceWith(content);
  stage.classList.add('portal-program-stage');
  if (catalog) {
    const hero = contentStage.querySelector(':scope > [data-layer="Hero"]');
    if (hero) content.prepend(hero);
    return;
  }

  const overview = content.querySelector('[data-layer="Program overview"]');
  const programTitle = overview.querySelector('h1');
  const cardTitle = document.createElement('h2');
  cardTitle.className = programTitle.className;
  cardTitle.style.cssText = programTitle.style.cssText;
  cardTitle.classList.add('portal-program-card-title');
  cardTitle.replaceChildren(...programTitle.childNodes);
  programTitle.replaceWith(cardTitle);

  const heading = document.createElement('header');
  heading.className = 'portal-section-heading';
  heading.dataset.layer = 'Section heading';
  heading.innerHTML = '<p data-slot="overline">Ruang pendaftar</p><h1>Detail program studi</h1><p>Periksa informasi program studi dan pilihan pendaftaran.</p>';
  content.prepend(heading);
}

function configureProgramDetail(stage) {
  const program = programs[browsingProgram];
  if (!demoProgramSlugs.includes(browsingProgram)) stage.querySelector('[data-layer="Durasi studi"]')?.remove();
  const accreditation = stage.querySelector('[data-layer="Accreditation"] [data-slot="badge"]');
  if (accreditation && program.accreditation !== 'Unggul') accreditation.dataset.variant = 'secondary';
  if (program.demoAdmission) return;
  stage.querySelector('[data-layer="Requirements"]')?.remove();
  const admission = stage.querySelector('[data-layer="Choose admission"]');
  const official = document.createElement('a');
  official.dataset.slot = 'button';
  official.dataset.variant = 'outline';
  official.href = program.level === 'S1' ? 'https://pmb.uii.ac.id/prodi/' : 'https://pmb.uii.ac.id/pascasarjana/program-studi/';
  official.append('Lihat informasi resmi UII');
  admission.innerHTML = '<h2>Informasi pendaftaran</h2><p>Lihat jalur, jadwal, dan persyaratan untuk program ini di web resmi PMB UII.</p>';
  admission.classList.add('program-official-admission');
  admission.append(official);
}

function normalizePortalPageHeadings(stage) {
  for (const section of stage.querySelectorAll('.portal-scroll [data-layer="Section heading"]')) {
    const heading = section.querySelector(':scope > .portal-section-heading') ?? section;
    const title = heading.querySelector(':scope > h1');
    if (!title) continue;
    heading.classList.add('portal-section-heading');
    const description = title.nextElementSibling;
    if (description?.matches('p, .text')) description.dataset.slot = 'page-description';
    const overline = title.previousElementSibling ?? document.createElement('p');
    overline.dataset.slot = 'overline';
    if (!overline.parentElement) {
      overline.textContent = 'Ruang pendaftar';
      title.before(overline);
    }
    if (section.parentElement.dataset.layer === 'Welcome') section.parentElement.classList.add('portal-page-heading-row');
  }
}

async function render(options = {}) {
  const { motion: pointer = false, keepScroll = true, focusHeading = false, pickedFile = false, catalogUpdate = false, resume, notice } = options;
  const token = ++generation;
  const motion = allowsMotion(pointer);
  const path = routeHref(key);
  const changingPage = !!visiblePath && path !== visiblePath;
  const next = resultKey();
  app.toggleAttribute('data-navigating', changingPage);
  startPageLoad(motion || !visiblePath);
  try {
    const [frame, sentFrame, shellFrame] = await Promise.all([
      next === 'public-help' ? getPublicHelpFrame() : getFrame(thumbnailId(next)),
      verificationSummaries.has(next) ? getFrame(thumbnailId('sent')) : null,
      isPortalProgram(key) ? getFrame(thumbnailId('draft')) : null
    ]);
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
    const env = {
      actions: nextActions, fieldFor, input, selectFor, select, copy: textValue, actionFor, actionLabel,
      linkFor: (name, action) => name === backToProgram ? sitePath('/program-studi/' + action[1]) : null,
      skip: (node, parent) => (savedForm && ['Choose payment', 'Secure payment'].includes(node[1])) ||
        (isBrowsingAccount(key) && ['Program pilihan', backToProgram].includes(node[1])) ||
        (isPortalCatalog(key) && ['Belum yakin dengan pilihanmu?', 'Four steps'].includes(node[1])) ||
        ((parent[1] === 'Desktop / Sidebar' || parent[1] === 'Pendaftaran / grup') &&
          (['Dokumen persyaratan', 'Formulir pendaftaran'].includes(node[1]) || /^Navigasi \/ (Dokumen|Formulir) \//.test(node[1]))) ||
        (!!node[4].program && !displayedPrograms.includes(node[4].program))
    };
    const stage = draw(shellFrame || frame, env);
    stage.classList.toggle('mobile-layout', (shellFrame || frame)[3][2] < 500);
    if (shellFrame) portalProgramContent(stage, draw(frame, env));
    if (key === 'detail' || key === 'portal-detail') configureProgramDetail(stage);
    if (lists.has(key) || (key === 'draft' && needsProgram())) {
      showRegistrationList(stage, key, recordsForDisplay(), nextActions, portalLink);
    }
    if (key === 'accepted') addWithdrawalToResult(stage, registration, nextActions, portalLink);
    if (key === 'withdrawal') showWithdrawal(stage, registration, nextActions, portalLink, reason => {
      if (!canRequestWithdrawal(registration)) return;
      registration.withdrawal = {
        programs: withdrawalPrograms(registration),
        reason,
        submittedAt: new Date().toISOString()
      };
      save();
      return navigate('withdrawal', { notice: 'Pengajuan pengunduran diri tersimpan.' });
    });
    stage.classList.toggle('saved-form', savedForm);
    stage.querySelector('[data-action][aria-label="Pembayaran"]')?.style.removeProperty('opacity');
    activeTabs(stage, next);
    wireFields(stage);
    catalogFeedback(stage);
    if (accountStep(key) === 'niu') wireNIUCopy(stage, nextActions);
    if (key === 'form') wireProgramChoices(stage, registration, savedForm, () => {
      save();
      const name = programs[registration.choices[0]]?.name;
      const sidebar = stage.querySelector('.portal-program-choices');
      if (sidebar) showSidebarPrograms(sidebar, registration.choices);
      const description = stage.querySelector('[data-layer="Section heading"] > .text:last-child .copy');
      if (description) description.textContent = name
        ? 'S1 ' + name + ' · ' + registration.offer.track + ' · ' + registration.offer.wave + '. Periksa data dari akunmu, lalu buat tagihan formulir.'
        : 'Lengkapi pilihan program studi dan data pendaftaran sebelum membuat tagihan.';
    });
    if (key === 'form' && !savedForm) {
      wirePaymentChoices(stage, registration.paymentMethod, id => { registration.paymentMethod = id; save(); });
    }
    if (key === 'pay') {
      const method = paymentMethod(registration.paymentMethod);
      if (paymentConfirmed()) wirePaymentConfirmation(stage, {
        phase: registration.phase, applicant: registration.applicant.name || defaults.name, method,
        invoiceNumber: registrationCodes(registration).invoice
      });
      else wirePaymentInstructions(stage, method);
    }
    for (const trigger of stage.querySelectorAll('[data-layer^="Icon / copy"][data-action]')) {
      trigger.classList.add('copy-action');
      const check = icon('check');
      check.classList.add('copied-icon');
      trigger.append(check);
    }
    if (isFilter(key)) {
      groupFilterHeading(stage);
      syncFilterCount(stage);
    }
    if (['upload', 'replace', 'review', 'review-revision'].includes(key)) {
      const openDocument = createDocumentPreview(stage);
      if (key === 'upload' || key === 'replace') wireUpload(stage, nextActions, pickedFile && motion, openDocument);
      const uploadTarget = key === 'upload' ? { kind: uploadDocument, select: selectUploadDocument }
        : key === 'replace' ? { kind: 'graduation', select: (_, pointer) => revealUpload(pointer), only: 'graduation' } : null;
      wireReadyDocuments(stage, documentSelection, openDocument, uploadTarget);
      if (key === 'review-revision') showReplacementPreview(stage, documentSelection(documentName('graduation')));
    }
    let submittedDetail;
    if (sentFrame || key === 'sent' || isSubmittedDocument(key)) {
      const documents = flatten(sentFrame || frame, node => node[1] === 'Document identity')
        .map(node => node[5].map(field => textValue(field, [node])));
      if (!isSubmittedDocument(key)) {
        showSubmittedDocuments(stage, documents, name => {
          const route = submittedDocumentRoute(name);
          return portalLink(route || 'sent', 'document-' + name, nextActions);
        }, key);
      } else {
        submittedDetail = documents.find(([name]) => submittedDocumentRoute(name) === key);
        const revisionLink = key === 'sent-kelulusan' && verificationSummary(key) === 'revision'
          ? portalLink('replace', 'revise-submitted-document', nextActions) : null;
        showSubmittedDocument(stage, submittedDetail, documentSelection(submittedDetail[0]), revisionLink);
      }
    }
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
      if (key === 'menu-form') {
        menu?.querySelector(`[data-action][aria-label="${registrationListLabel}"]`)?.setAttribute('aria-current', 'location');
      }
      if (!isPublic(key)) {
        addWithdrawalMenuItem(menu?.querySelector('[data-layer="Pendaftaran / grup"]'), null,
          key === 'menu-withdrawals' ? 'location' : null, nextActions);
      }
    }
    const portal = !isPublic(key);
    stage.classList.toggle('public-pmb-stage', !portal && (isCatalog(key) || key === 'detail' || key === 'public-help'));
    stage.classList.toggle('account-stage', isAccount(key));
    stage.classList.toggle('public-help', key === 'public-help');
    if (key === 'public-help') {
      for (const current of stage.querySelectorAll('header > [data-layer="Panduan"], footer > [data-layer="Pusat bantuan"]')) {
        current.setAttribute('aria-current', 'page');
      }
    }
    stage.classList.toggle('portal-help', key === 'help');
    if (portal) {
      portalShell(stage, nextActions);
      normalizePortalPageHeadings(stage);
      const codes = registrationCodes(registration);
      const breadcrumbs = {
        'portal-detail': {
          parentRoute: isPortalCatalog(history.state?.pmbPreviousRoute) ? history.state.pmbPreviousRoute : 'portal-catalog',
          parentLabel: 'Program studi',
          name: programs[browsingProgram].name
        },
        upload: { parentRoute: 'bill', parentLabel: codes.registration, name: 'Unggah dokumen' },
        review: { parentRoute: 'upload', parentLabel: 'Unggah dokumen', name: 'Tinjau dokumen' },
        replace: { parentRoute: 'revision', parentLabel: codes.registration, name: 'Revisi dokumen' },
        'review-revision': { parentRoute: 'replace', parentLabel: 'Revisi dokumen', name: 'Tinjau revisi' },
        sent: { parentRoute: verificationSummary(key), parentLabel: codes.registration, name: 'Berkas terkirim' },
        letter: { parentRoute: 'accepted', parentLabel: codes.registration, name: 'Surat penerimaan' },
        withdrawal: { parentRoute: 'withdrawals', parentLabel: withdrawalListLabel, name: codes.registration }
      };
      const recordTrail = registration.id && !isMenu(key) && isScopedRoute(key)
        ? { parentRoute: key === 'pay' ? 'invoices' : 'registrations', parentLabel: key === 'pay' ? 'Pembayaran' : registrationListLabel,
            name: key === 'form' ? 'Formulir pendaftaran' : key === 'pay' ? codes.invoice : codes.registration }
        : null;
      const trail = submittedDetail
        ? { parentRoute: verificationSummary(key), parentLabel: codes.registration, name: submittedDetail[0] }
        : breadcrumbs[key] ?? recordTrail;
      if (trail) showPortalBreadcrumb(stage, trail, nextActions);
      wirePortalNotifications(stage, registration.phase, (destination, pointer) => {
        if (pendingSubmission) return;
        if (key === 'replace' && destination === 'replace') revealUpload(pointer);
        else navigate(destination, { motion: pointer });
      });
    }
    if (stage.classList.contains('mobile-layout') && !isMenu(key)) mobileNavigation(stage, portal, nextActions);
    const updatedCatalog = current?.classList.contains('mobile-layout') === stage.classList.contains('mobile-layout') &&
      replaceCatalogResults(current, stage, nextActions);
    const shown = updatedCatalog ? current : stage;
    if (updatedCatalog) updateFilterIndicator(shown);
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
    document.body.style.backgroundColor = stage.style.backgroundColor || 'var(--background)';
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
      if (openMenuOnRender) {
        openMenuOnRender = false;
        app.querySelector('.mobile-nav-toggle')?.click();
      }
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
  const paymentChoices = app.querySelector('.payment-methods');
  inputs.forEach(input => { input.readOnly = true; });
  if (paymentChoices) paymentChoices.disabled = true;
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
        if (paymentChoices) paymentChoices.disabled = false;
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

function documentSelection(name) {
  const kind = documentKind(name);
  const revised = kind === 'graduation' && (key === 'review-revision' || (registration.revised && isSubmittedView(key)));
  const slot = revised ? 'replacement' : kind;
  return {
    upload: uploadPreviews.get((registration.id ?? 'demo') + ':' + slot),
    replaced: revised || Boolean(registration.documentFiles?.[kind])
  };
}

function selectUploadDocument(kind, motion) {
  if (key !== 'upload') return;
  if (uploadDocument === kind) return revealUpload(motion);
  uploadDocument = kind;
  uploadError = '';
  render().then(() => {
    if (key === 'upload' && uploadDocument === kind) revealUpload(motion);
  });
}

function pick() {
  app.querySelector('.upload-input')?.click();
}

function clearUploadPreview(id) {
  const previous = uploadPreviews.get(id);
  if (previous) URL.revokeObjectURL(previous.url);
  uploadPreviews.delete(id);
}

function acceptFile(kind, file, motion) {
  if (!file || (kind === 'replacement' ? key !== 'replace' : key !== 'upload' || !documentName(kind))) return;
  if (key === 'upload') uploadDocument = kind;
  const extension = file.name.toLowerCase().split('.').at(-1);
  const accepted = kind === 'photo' ? ['jpg', 'jpeg', 'png'] : ['pdf', 'jpg', 'jpeg', 'png'];
  const knownType = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', pdf: 'application/pdf' }[extension];
  if (!accepted.includes(extension) || (file.type && knownType !== file.type)) {
    uploadError = kind === 'photo' ? 'Pilih gambar JPG atau PNG.' : 'Pilih berkas PDF, JPG, atau PNG.';
  } else if (!file.size || file.size > 5 * 1024 * 1024) {
    uploadError = !file.size ? 'Berkas kosong. Pilih berkas lain.' : 'Ukuran berkas melebihi 5 MB.';
  } else {
    const id = (registration.id ?? 'demo') + ':' + kind;
    clearUploadPreview(id);
    uploadPreviews.set(id, { url: URL.createObjectURL(file), image: extension !== 'pdf' });
    uploadError = '';
    if (kind === 'photo' || kind === 'replacement') {
      registration[kind] = filename(file);
      registration[kind + 'Ready'] = true;
    } else {
      registration.documentFiles = { ...registration.documentFiles, [kind]: filename(file) };
    }
    save();
  }
  const current = key;
  const pickedFile = !uploadError;
  render({ pickedFile, motion }).then(() => {
    if (key !== current) return;
    revealUpload(motion);
    if (pickedFile) announce('Berkas siap ditinjau.', motion);
  });
}

function wireUpload(stage, nextActions, animateSelection, openDocument) {
  const kind = key === 'upload' ? uploadDocument : 'replacement';
  const photo = kind === 'photo';
  const revision = kind === 'replacement';
  const selectedFile = photo || revision ? registration[kind + 'Ready'] && registration[kind] : registration.documentFiles?.[kind];
  const previewId = (registration.id ?? 'demo') + ':' + kind;
  const selected = selectedFile ? uploadPreviews.get(previewId) : null;
  const previous = stage.querySelector('[data-layer="Upload zone"], [data-layer="Replacement upload"]');
  if (!previous) return;
  previous.querySelectorAll('[data-action]').forEach(el => nextActions.delete(el.dataset.action));
  const zone = document.createElement('div');
  zone.id = 'document-upload';
  zone.className = 'upload-zone';
  zone.dataset.slot = 'empty';
  zone.setAttribute('aria-labelledby', 'upload-title');
  zone.innerHTML = `
    <div class="upload-header" data-slot="empty-header">
      <div class="upload-media" data-slot="empty-icon"></div>
      <h3 id="upload-title" data-slot="empty-title"></h3>
      <p id="upload-description" data-slot="empty-description"></p>
    </div>
    <div class="upload-actions" data-slot="empty-content">
      <button class="upload-choose" data-slot="button" data-variant="outline" type="button" aria-describedby="upload-description"></button>
      <input class="upload-input" type="file" hidden>
    </div>
  `;
  const name = documentName(revision ? 'graduation' : kind);
  const existingName = revision ? 'Berkas sebelumnya' : name;
  const existingRow = !photo && [...stage.querySelectorAll('[data-layer="Document identity"]')]
    .find(row => row.querySelector('[data-layer="Nama dokumen"]')?.textContent.trim() === existingName);
  const currentFile = selectedFile || (existingRow && existingRow.querySelector('.file-label')?.textContent.trim());
  const preview = documentMedia(name, revision && selectedFile
    ? { upload: selected, replaced: true } : documentSelection(name));
  const heading = zone.querySelector('h3');
  const description = zone.querySelector('#upload-description');
  const media = zone.querySelector('.upload-media');
  const controls = zone.querySelector('.upload-actions');
  const choose = zone.querySelector('.upload-choose');
  const input = zone.querySelector('.upload-input');
  heading.textContent = revision ? 'Unggah dokumen pengganti' : (photo ? 'Unggah ' : 'Ganti ') + name.toLowerCase();
  const fileRules = (photo ? 'JPG atau PNG' : 'PDF, JPG, atau PNG') + ' · Maks. 5 MB';
  const dragHint = document.createElement('span');
  dragHint.className = 'upload-drag-hint';
  dragHint.textContent = currentFile
    ? 'Seret berkas pengganti ke sini atau pilih dari perangkat.'
    : 'Seret berkas ke sini atau pilih dari perangkat.';
  description.append(dragHint, document.createTextNode(fileRules));
  input.accept = photo ? '.jpg,.jpeg,.png' : '.pdf,.jpg,.jpeg,.png';
  const uploadIcon = icon('upload');
  uploadIcon.dataset.icon = 'inline-start';
  choose.append(uploadIcon, currentFile ? 'Ganti berkas' : 'Pilih berkas');
  choose.addEventListener('click', pick);
  input.addEventListener('change', () => {
    if (input.isConnected) acceptFile(kind, input.files[0], !choose.matches(':focus-visible'));
  });
  const fileLabel = preview.sample ? currentFile + ' · Berkas contoh' : currentFile;
  if (currentFile) {
    const file = document.createElement('p');
    file.className = 'upload-file-name';
    file.textContent = fileLabel;
    heading.after(file);
    if (!preview.imageUrl && !preview.pdfUrl) {
      dragHint.classList.remove('upload-drag-hint');
      dragHint.textContent = 'Pilih ulang berkas untuk menampilkan pratinjau. ';
    }
  }
  if (currentFile && (preview.imageUrl || preview.pdfUrl)) {
    const view = document.createElement('button');
    view.type = 'button';
    view.className = 'upload-preview-trigger';
    view.setAttribute('aria-haspopup', 'dialog');
    view.setAttribute('aria-label', 'Perbesar pratinjau ' + name.toLowerCase());
    view.addEventListener('click', () => openDocument({ name, file: fileLabel, ...preview }));
    if (preview.imageUrl) {
      const image = document.createElement('img');
      image.className = 'upload-photo-preview';
      image.alt = '';
      image.src = preview.imageUrl;
      view.append(image);
    } else {
      const thumbnail = document.createElement('span');
      thumbnail.className = 'upload-pdf-preview';
      view.append(thumbnail);
      showPdfPreview(thumbnail, preview.pdfUrl, true);
    }
    view.append(icon('eye'));
    media.append(view);
    media.toggleAttribute('data-feedback-enter', animateSelection);
  } else {
    media.append(icon(currentFile ? 'note' : 'upload'));
  }
  previous.replaceWith(zone);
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
    error.id = 'upload-error';
    error.className = 'field-error';
    error.setAttribute('role', 'alert');
    error.textContent = uploadError;
    zone.append(error);
    zone.setAttribute('data-invalid', '');
    choose.setAttribute('aria-describedby', 'upload-description upload-error');
  }
  if (selectedFile) {
    if (selected && !selected.image) {
      const link = document.createElement('a');
      link.className = 'document-pdf-action';
      link.dataset.slot = 'button';
      link.dataset.variant = 'outline';
      link.href = selected.url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = 'Buka PDF';
      zone.append(link);
    }
    if (photo || revision) {
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.dataset.slot = 'button';
      remove.dataset.variant = 'ghost';
      remove.textContent = 'Hapus';
      remove.setAttribute('aria-label', 'Hapus berkas terpilih');
      remove.addEventListener('click', event => {
        clearUploadPreview(previewId);
        registration[kind] = defaults[kind];
        registration[kind + 'Ready'] = false;
        uploadError = '';
        save();
        render().then(() => {
          app.querySelector('.upload-choose')?.focus({ preventScroll: true });
          announce('Berkas terpilih dihapus.', event.detail > 0);
        });
      });
      controls.append(remove);
    }
    if (revision) {
      const next = document.createElement('button');
      next.type = 'button';
      next.className = 'web-primary action-feedback review-revision-action';
      next.textContent = 'Tinjau revisi';
      next.addEventListener('click', event => navigate('review-revision', { motion: event.detail > 0 }));
      zone.after(next);
    }
  }
  const uploadRow = stage.querySelector('[data-layer^="Dokumen / Belum diunggah"], [data-layer^="Dokumen / Perlu revisi"]');
  if (uploadRow) {
    if (!revision && registration.photoReady) successBadge(uploadRow.querySelector('[data-layer="Badge / neutral-upload"]'));
    nextActions.delete(uploadRow.dataset.action);
    for (const attr of ['data-action', 'role', 'tabindex', 'aria-label']) uploadRow.removeAttribute(attr);
    uploadRow.classList.remove('surface-feedback');
    uploadRow.querySelectorAll('[data-layer="Unggah"], [data-layer="Perbaiki"], [data-layer^="Icon / chevron-right"]').forEach(el => el.remove());
  }
  const review = stage.querySelector('[data-layer="Action / Tinjau & kirim berkas"]');
  if (review) {
    review.setAttribute('role', 'button');
    review.setAttribute('aria-label', 'Tinjau & kirim berkas');
    review.setAttribute('aria-disabled', String(!registration.photoReady));
    if (!registration.photoReady) review.setAttribute('aria-description', 'Lengkapi pas foto terbaru sebelum meninjau berkas.');
    if (registration.photoReady) {
      review.classList.add('web-primary', 'action-feedback');
      review.dataset.variant = 'default';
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
    return navigate(isPortalFilter(key) ? 'portal-filter' : 'filter', { keepScroll: true, motion });
  }
  Object.assign(filter, filterDraft);
  return navigate(filterCatalogs[key], { motion });
}

function startRegistration(slug, source = state) {
  const existing = Object.values(records).find(record => record.phase === 'draft' && record.choices[0] === slug);
  if (existing) registration = existing;
  else {
    const id = nextRegistrationId(records);
    registration = registrationRecord(slug, defaults, source, id);
    records[id] = registration;
  }
  uploadDocument = 'photo';
  save();
}

async function activate({ action, name, label }, motion, trigger) {
  const [type, destination, sub] = action;
  const visit = (route, settings) => navigate(route, { motion, trigger, ...settings });
  if (type === 'ROUTE') {
    if (name === 'Action / Reset pencarian' || (destination === 'portal-catalog' && isPublic(key))) deleteFilters();
    const parentLink = trigger.dataset.action === 'verification-breadcrumb' ||
      trigger.dataset.slot === 'sidebar-menu-button' && usesSummaryNavigation(key);
    if (parentLink && history.state?.pmbPreviousRoute === destination) return history.back();
    return visit(destination, { keepScroll: isCatalog(key) && isCatalog(destination) });
  }
  if (type === 'REGISTRATION') {
    if (!Object.hasOwn(records, sub)) return;
    registration = records[sub];
    uploadDocument = 'photo';
    return visit(destination);
  }
  if (type === 'PROGRAM') {
    browsingProgram = destination;
    return visit(isPortalCatalog(key) ? 'portal-detail' : 'detail');
  }
  if (type === 'PURCHASE') {
    state.signedIn = true;
    startRegistration(destination);
    return visit('form');
  }
  if (type === 'COPY') {
    const subject = label.replace(/^Salin (.)/, (_, first) => first.toUpperCase());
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
  if (next === 'login' && (key === 'detail' || key === 'menu-detail')) { state.pendingProgram = browsingProgram; save(); }
  if (isFilter(key)) {
    if (/Tutup filter/.test(name)) return closeTemporaryPage(motion);
    if (/Tampilkan hasil|Reset filter/.test(name)) return applyFilters(name, motion);
  }
  if (/Reset pencarian/.test(name)) deleteFilters();
  if (isCatalog(key) && isPublic(key) && isMenu(next)) next = 'menu-public';
  if (isWithdrawal(key) && isMenu(next)) next = 'menu-withdrawals';
  if (key === 'help' && next === 'menu-public') {
    next = { draft: 'menu-draft', bill: 'menu-pay', paid: 'menu-upload', revision: 'menu-revision' }[registration.phase] || 'menu-sent';
  }
  if (!isPublic(key) && /^(Ringkasan|Ringkasan pendaftaran)$/i.test(label)) next = registration.id || state.signedIn ? 'registrations' : ringkasan();
  if (key === 'review-revision' && next === 'replace') return visit(next)?.then(() => revealUpload(motion));
  const submittingForm = key === 'form' && name === 'Action / ' + createBillLabel;
  if (submittingForm && formSaved()) return visit(ringkasan());
  if (submittingForm && !validChoices(registration)) {
    const error = app.querySelector('#program-choice-error');
    error.hidden = false;
    for (const field of app.querySelectorAll('.program-choice-trigger[data-placeholder]')) {
      field.setAttribute('aria-invalid', 'true');
      field.closest('[data-slot="field"]').setAttribute('data-invalid', '');
    }
    error.focus();
    return;
  }
  if (key === 'pay' && next === 'upload' && !['bill', 'draft', 'paid'].includes(registration.phase)) return visit(ringkasan());
  const canSubmit = (key !== 'form' || submittingForm) && !(key === 'pay' && paymentConfirmed());
  const step = accountStep(key);
  const submission = canSubmit && submissions[step]?.next === next ? submissions[step] : undefined;
  if (submission?.fields && !validate(submission.fields)) return;
  if (submission && !await simulateSubmission(trigger, submission.pending, motion)) return;
  if (step === 'login' && next === 'form') {
    state.signedIn = true;
    if (isBrowsingAccount(key)) {
      deleteFilters();
      next = 'portal-catalog';
    } else {
      startRegistration(loginProgram());
      delete state.pendingProgram;
    }
  } else if (isBrowsingAccount(key) && isAccount(next)) {
    next += '-browse';
  }
  if (submittingForm) {
    if (!preview && !registration.id) startRegistration(primaryProgram(), registration);
    registration.phase = 'bill';
  }
  if (key === 'pay' && next === 'upload') {
    registration.phase = 'paid';
  }
  if (key === 'replace' && next === 'review-revision') return pick();
  if (key === 'review' && next === 'waiting') {
    registration.photoReady = false;
    registration.phase = 'waiting';
  }
  if (key === 'review-revision' && next === 'waiting') {
    registration.replacementReady = false;
    registration.revised = true;
    registration.phase = 'waiting';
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
  if (!el || (native && native !== el)) return;
  if (el.matches('a[data-slot="link"]')) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
  } else if (native && native.tagName !== 'BUTTON') return;
  runAction(el, event.detail > 0);
});
app.addEventListener('keydown', event => {
  if (!['Enter', ' '].includes(event.key) || !event.target.matches('[data-action]:not(a, button)')) return;
  event.preventDefault();
  if (!event.repeat) runAction(event.target);
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.defaultPrevented || (!isMenu(key) && !isFilter(key))) return;
  if (app.querySelector('.mobile-drawer[open]')) return;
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
if (previewStart || legacyPreview) save();
render();
