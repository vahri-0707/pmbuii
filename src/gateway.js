import { icon, iconButton, markRequired, passwordToggle } from './controls.js';
import { enrollmentAccess, handoffToPersonalRegistration } from './enrollment-navigation.js';
import { mountDemoLinks } from './demo.js';
import { sitePath } from './site-path.js';
import { allowsMotion, announce, dismissNotice, setTaskStatus } from './feedback.js';

const account = '24123456';
const startPassword = 'DemoUII123!';
const codes = { authenticator: '123456', whatsapp: '654321' };
const recoveryPassword = 'BaruUII123!';
const submitDuration = 420;
const progressLabels = {
  login: 'Memeriksa akun…', error: 'Memeriksa akun…', mfa: 'Memverifikasi kode…',
  recover: 'Memproses permintaan kode…', otp: 'Memverifikasi kode…', reset: 'Menyimpan kata sandi…'
};
const helpURL = 'https://bsi.uii.ac.id/sso/';
const setupURL = 'https://bsi.uii.ac.id/aktivasi-mfa/';
const portal = sitePath('/gateway');
const statePage = sitePath('/gateway/state');
const explorer = location.pathname.replace(/\/$/, '') === statePage;
const params = new URLSearchParams(location.search);
const enrollmentReturn = explorer ? null : enrollmentAccess(params.get('registrasi'));
const clean = params.get('bersih') === '1';

const screens = {
  login: {
    ref: 'L1', name: 'Masuk', title: 'Masuk ke UII Gateway',
    description: 'Gunakan akun UII untuk mengakses layanan kampus.',
    fields: ['account', 'password'], action: 'Masuk', secondary: ['Lupa kata sandi?', 'recover']
  },
  error: {
    ref: 'L2', name: 'Gagal masuk', title: 'Masuk ke UII Gateway',
    description: 'Gunakan akun UII untuk mengakses layanan kampus.',
    fields: ['account', 'password'], action: 'Coba lagi', secondary: ['Lupa kata sandi?', 'recover'],
    notice: ['Gagal masuk', 'Periksa ID akun dan kata sandi, lalu coba lagi.']
  },
  mfa: {
    ref: 'L3', name: 'Verifikasi autentikator', title: 'Verifikasi akun',
    description: 'Buka aplikasi autentikator untuk akun UII Anda.',
    fields: ['authenticator'], action: 'Verifikasi', back: ['Kembali ke halaman masuk', 'login'],
    secondary: ['Panduan aktivasi autentikator', setupURL]
  },
  signed: {
    ref: 'L4', name: 'Akun terverifikasi', title: 'Akun terverifikasi',
    description: 'Akun Anda siap digunakan. Lanjutkan ke layanan UII Gateway.',
    action: 'Buka UII Gateway'
  },
  recover: {
    ref: 'R1', name: 'Identitas pemulihan', title: 'Pulihkan akun',
    description: 'Masukkan identitas akun untuk meminta kode verifikasi melalui WhatsApp.',
    fields: ['identity'], action: 'Kirim kode WhatsApp', step: 0
  },
  otp: {
    ref: 'R2', name: 'Verifikasi WhatsApp', title: 'Periksa WhatsApp',
    description: 'Masukkan kode yang dikirim ke nomor WhatsApp terdaftar untuk akun Anda.',
    fields: ['whatsapp'], action: 'Verifikasi kode', step: 1,
    previous: ['Ubah identitas akun', 'recover'],
    secondary: ['Butuh bantuan dengan kode?', helpURL]
  },
  reset: {
    ref: 'R3', name: 'Atur kata sandi', title: 'Atur kata sandi baru',
    description: 'Pilih kata sandi baru untuk akun UII Anda.',
    fields: ['newPassword', 'confirmPassword'], action: 'Simpan kata sandi', step: 2,
    previous: ['Kembali ke verifikasi', 'otp']
  },
  done: {
    ref: 'R4', name: 'Pemulihan selesai', title: 'Pemulihan selesai',
    action: 'Kembali ke halaman masuk', step: 3, success: true
  }
};

const fields = {
  account: { label: 'ID akun', placeholder: 'NIM, NIK, atau NIU' },
  password: { label: 'Kata sandi', placeholder: 'Masukkan kata sandi', password: true },
  authenticator: { label: 'Kode autentikator', placeholder: '6 digit', hint: 'Masukkan kode terbaru dari aplikasi autentikator.', code: true },
  identity: { label: 'NIM atau NIK', placeholder: 'Masukkan NIM atau NIK', hint: 'Gunakan nomor induk yang terhubung ke akun UII.' },
  whatsapp: { label: 'Kode WhatsApp', placeholder: 'Masukkan kode', hint: 'Gunakan kode dari IT Support BSI UII.', code: true },
  newPassword: { label: 'Kata sandi baru', placeholder: 'Masukkan kata sandi baru', password: true,
    hint: 'Minimal 8 karakter dengan huruf kapital, angka, dan simbol.' },
  confirmPassword: { label: 'Konfirmasi kata sandi', placeholder: 'Ulangi kata sandi baru', password: true }
};

const app = document.querySelector('#app');
const toolBar = document.querySelector('.demo-tools');
const demoToggle = document.querySelector('#demo-toggle');
const panel = document.querySelector('#demo-panel');
const restart = document.querySelector('#restart-demo');
const selected = params.get('layar');
let current = explorer && Object.hasOwn(screens, selected) ? selected : 'login';
let picked = {};
let password = startPassword;
let values = {};
let pending;

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function link(label, destination, back = false) {
  const local = Object.hasOwn(screens, destination);
  const a = make('a');
  a.dataset.slot = 'link';
  a.href = local ? (explorer ? statePage + '?layar=' + destination : portal) : destination;
  if (back) a.append(icon('arrowLeft'));
  a.append(label);
  if (local) a.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    go(destination, true, event.detail === 0);
  });
  else {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  return a;
}

function campusPanel() {
  const aside = make('aside', 'gateway-campus');
  const caption = make('div', 'gateway-campus-caption');
  caption.append(make('h2', '', 'UII Gateway'),
    make('p', '', 'Layanan akademik dan administrasi\nUniversitas Islam Indonesia'));
  aside.append(caption);
  return aside;
}

function stepper() {
  const list = make('ol', 'gateway-stepper');
  list.setAttribute('aria-label', 'Progres pemulihan akun');
  ['Identitas', 'Verifikasi', 'Kata sandi'].forEach((label, index) => {
    const item = make('li', 'gateway-step');
    const name = make('span', 'gateway-step-label');
    const marker = make('span', 'gateway-step-marker');
    marker.setAttribute('aria-hidden', 'true');
    marker.append(make('span', 'gateway-step-number', (index + 1) + '.'), icon('check'));
    name.append(marker, label);
    item.append(name, make('span', 'sr-only'));
    list.append(item);
  });
  return list;
}

function updateStepper(list, active, motion) {
  list.toggleAttribute('data-motion', motion);
  [...list.children].forEach((item, index) => {
    item.dataset.status = index < active ? 'done' : index === active ? 'current' : 'next';
    item.querySelector('.sr-only').textContent = index < active ? 'Selesai' : index > active ? 'Belum dimulai' : '';
    if (index === active) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  });
}

function banner(title, text, success = false) {
  const box = make('div', 'gateway-banner');
  box.dataset.slot = 'alert';
  box.dataset.variant = success ? 'success' : 'destructive';
  box.setAttribute('role', success ? 'status' : 'alert');
  box.tabIndex = -1;
  const heading = make('div', 'gateway-banner-heading');
  heading.dataset.slot = 'alert-title';
  heading.append(icon(success ? 'check' : 'circleAlert'), title);
  const description = make('p', '', text);
  description.dataset.slot = 'alert-description';
  box.append(heading, description);
  return box;
}

function field(name) {
  const spec = fields[name];
  const wrap = make('div', 'gateway-field');
  wrap.dataset.slot = 'field';
  const label = make('label', '', spec.label);
  label.dataset.slot = 'field-label';
  label.htmlFor = 'gateway-' + name;
  markRequired(label);
  const control = make('div', 'gateway-input web-control');
  control.dataset.slot = 'input-group';
  const input = make('input', 'edit');
  input.dataset.slot = 'input';
  input.id = label.htmlFor;
  input.name = name;
  input.type = spec.password ? 'password' : 'text';
  input.placeholder = spec.placeholder;
  input.value = values[name] ?? (current === 'error' && name === 'account' ? account : '');
  input.required = true;
  input.autocomplete = 'off';
  input.spellcheck = false;
  if (spec.code) {
    input.inputMode = 'numeric';
    input.maxLength = 6;
  }
  control.append(input);
  if (spec.password) {
    control.append(passwordToggle(input, spec.label.toLowerCase()));
  }
  wrap.append(label, control);
  if (spec.hint) {
    const hint = make('p', '', spec.hint);
    hint.dataset.slot = 'field-description';
    hint.id = input.id + '-hint';
    input.setAttribute('aria-describedby', hint.id);
    wrap.append(hint);
  }
  input.addEventListener('input', () => clearError(input));
  return wrap;
}

function clearError(input) {
  input.removeAttribute('aria-invalid');
  input.closest('[data-slot="field"]').removeAttribute('data-invalid');
  document.getElementById(input.id + '-error')?.remove();
  const hint = document.getElementById(input.id + '-hint');
  if (hint) input.setAttribute('aria-describedby', hint.id);
  else input.removeAttribute('aria-describedby');
}

function showError(input, message) {
  clearError(input);
  const error = make('p', 'field-error', message);
  error.dataset.slot = 'field-error';
  error.id = input.id + '-error';
  error.setAttribute('role', 'alert');
  const hint = input.getAttribute('aria-describedby');
  input.setAttribute('aria-describedby', hint ? hint + ' ' + error.id : error.id);
  input.setAttribute('aria-invalid', 'true');
  const field = input.closest('[data-slot="field"]');
  field.setAttribute('data-invalid', '');
  field.append(error);
  input.focus();
}

function mountForm(recovery) {
  const shell = make('div', 'gateway-shell');
  const side = make('div', 'gateway-account');
  const header = make('header', 'gateway-header');
  const logo = make('img', 'gateway-logo');
  logo.src = sitePath('/assets/7f17c4064f41210d37ab8fe75c1c86772e04dd0a.png');
  logo.alt = 'Universitas Islam Indonesia';
  header.append(logo, link('Bantuan akun', helpURL));
  const region = make('main', recovery ? 'gateway-main gateway-main-recovery' : 'gateway-main');
  const form = make('form', 'gateway-form');
  form.setAttribute('aria-labelledby', 'gateway-title');
  form.noValidate = true;
  let pointerSubmit = false;
  form.addEventListener('click', event => {
    if (event.target.closest('.gateway-primary')) pointerSubmit = event.detail > 0;
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    submitForm(form, event.submitter || form.querySelector('.gateway-primary'), pointerSubmit);
    pointerSubmit = false;
  });
  if (recovery) {
    form.classList.add('gateway-recovery');
    const back = link('Kembali ke halaman masuk', 'login', true);
    form.append(back, stepper(), make('h1'));
  }
  region.append(form);
  const footer = make('footer', 'gateway-footer', '© Universitas Islam Indonesia');
  side.append(header, region, footer);
  shell.append(campusPanel(), side);
  app.replaceChildren(shell);
  return form;
}

function render({ focus = false, instant = false } = {}) {
  const spec = screens[current];
  const recovery = spec.step !== undefined;
  const previousForm = recovery && app.querySelector('.gateway-recovery');
  const form = previousForm || mountForm(recovery);
  form.removeAttribute('aria-busy');
  const motion = allowsMotion(focus && !instant);
  const title = recovery ? form.querySelector('h1') : make('h1');
  title.textContent = spec.title;
  title.id = 'gateway-title';
  title.tabIndex = -1;
  const body = recovery ? make('div', 'gateway-recovery-body') : form;
  body.toggleAttribute('data-feedback-enter', motion);
  if (recovery) {
    updateStepper(form.querySelector('.gateway-stepper'), spec.step, !!previousForm && motion);
    if (spec.description) body.append(make('p', 'gateway-recovery-description', spec.description));
    form.querySelector('.gateway-recovery-body')?.remove();
    form.append(body);
  } else {
    if (spec.back) form.append(link(...spec.back, true));
    const intro = make('div', 'gateway-intro');
    intro.append(title);
    if (spec.description) intro.append(make('p', '', current === 'signed' && enrollmentReturn
      ? 'Buka UII Personal untuk mengisi data dan mengunggah dokumen registrasi.'
      : spec.description));
    body.append(intro);
  }
  if (spec.notice) body.append(banner(...spec.notice));
  if (spec.fields) {
    const group = make('div', 'gateway-fields');
    group.dataset.slot = 'field-group';
    group.append(...spec.fields.map(field));
    body.append(group);
  }
  if (spec.success) body.append(banner('Kata sandi berhasil diubah', 'Gunakan kata sandi baru saat masuk ke UII Gateway.', true));
  const actions = make('div', 'gateway-actions');
  const submit = make('button', 'gateway-primary action-feedback primary-action');
  submit.dataset.slot = 'button';
  submit.dataset.variant = 'default';
  submit.type = 'submit';
  const arrow = icon('arrowRight');
  arrow.dataset.icon = 'inline-end';
  submit.append(make('span', '', current === 'signed' && enrollmentReturn ? 'Buka UII Personal' : spec.action), arrow);
  actions.append(submit);
  if (spec.previous) actions.append(link(...spec.previous));
  if (spec.secondary) actions.append(link(...spec.secondary));
  body.append(actions);
  document.title = spec.title + ' · UII Gateway';
  if (focus) {
    scrollTo(0, 0);
    (spec.notice ? form.querySelector('[role="alert"]') : title).focus({ preventScroll: true });
  }
}

function go(next, focus = true, instant = false) {
  clearTimeout(pending);
  pending = undefined;
  setTaskStatus('');
  current = next;
  if (explorer) {
    const query = new URLSearchParams({ layar: next });
    if (clean) query.set('bersih', '1');
    history.replaceState(null, '', statePage + '?' + query);
  }
  render({ focus, instant });
  updatePanel();
}

function submitForm(form, button, motion) {
  if (pending) return;
  const scene = current;
  const spec = screens[scene];
  if (scene === 'signed') {
    if (enrollmentReturn) {
      const destination = handoffToPersonalRegistration(enrollmentReturn);
      if (destination) location.replace(destination);
      else announce('Sesi registrasi belum dapat disimpan. Coba lagi.', motion);
      return;
    }
    announce('Alur masuk demo selesai.', motion);
    return;
  }
  if (scene === 'done') { go('login', true, !motion); return; }
  const data = new FormData(form);
  const read = name => String(data.get(name) ?? '');
  const invalid = (name, message) => showError(form.elements.namedItem(name), message);
  for (const name of spec.fields) {
    if (!read(name).trim()) { invalid(name, 'Isi ' + fields[name].label.toLowerCase() + ' untuk melanjutkan.'); return; }
  }
  if (scene === 'recover' && !/^\d+$/.test(read('identity'))) {
    invalid('identity', 'Masukkan NIM atau NIK dalam angka.');
    return;
  }
  if (scene === 'reset') {
    const value = read('newPassword');
    if (value.length < 8 || !/[A-Z]/.test(value) || !/\d/.test(value) || !/[^\w\s]/.test(value)) {
      invalid('newPassword', 'Gunakan minimal 8 karakter dengan huruf kapital, angka, dan simbol.');
      return;
    }
    if (value !== read('confirmPassword')) { invalid('confirmPassword', 'Kata sandi belum sama.'); return; }
  }
  const inputs = [...form.querySelectorAll('input')];
  inputs.forEach(input => { input.readOnly = true; });
  button.setAttribute('aria-disabled', 'true');
  button.setAttribute('data-submitting', '');
  form.setAttribute('aria-busy', 'true');
  button.style.setProperty('--submission-duration', submitDuration + 'ms');
  button.toggleAttribute('data-motion', motion);
  const buttonLabel = button.querySelector('span');
  buttonLabel.textContent = progressLabels[scene];
  setTaskStatus(progressLabels[scene]);
  pending = setTimeout(() => {
    pending = undefined;
    let next;
    if (scene === 'login' || scene === 'error') {
      values = { account: read('account').trim() };
      next = values.account === account && read('password') === password ? 'mfa' : 'error';
    } else if (scene === 'mfa' || scene === 'otp') {
      const key = scene === 'mfa' ? 'authenticator' : 'whatsapp';
      if (read(key).trim() !== codes[key]) {
        form.removeAttribute('aria-busy');
        button.removeAttribute('aria-disabled');
        button.removeAttribute('data-submitting');
        button.removeAttribute('data-motion');
        buttonLabel.textContent = spec.action;
        inputs.forEach(input => { input.readOnly = false; });
        setTaskStatus('');
        invalid(key, scene === 'mfa' ? 'Kode autentikator tidak sesuai. Coba lagi.' :
          'Kode belum dapat diverifikasi. Periksa kode terbaru lalu coba lagi.');
        return;
      }
      next = scene === 'mfa' ? 'signed' : 'reset';
    } else if (scene === 'recover') {
      values.identity = read('identity');
      next = 'otp';
    } else {
      password = read('newPassword');
      values = { account };
      next = 'done';
    }
    go(next, true, !motion);
  }, submitDuration);
}

function fillExample() {
  if (pending) return;
  const sample = { account, password, authenticator: codes.authenticator, whatsapp: codes.whatsapp,
    identity: account, newPassword: recoveryPassword, confirmPassword: recoveryPassword };
  for (const input of app.querySelectorAll('input')) {
    input.value = sample[input.name];
    clearError(input);
  }
  closePanel();
  app.querySelector('input')?.focus();
}

function closePanel() {
  panel.hidden = true;
  demoToggle.setAttribute('aria-expanded', 'false');
}

function openPanel(event) {
  panel.toggleAttribute('data-keyboard', event?.detail === 0);
  panel.hidden = false;
  demoToggle.setAttribute('aria-expanded', 'true');
  if (event) panel.querySelector('.field-icon').focus();
}

function updatePanel() {
  const list = panel.querySelector('.demo-list');
  list.replaceChildren();
  if (explorer) {
    for (const [key, spec] of Object.entries(screens)) {
      const a = make('a', 'demo-option gateway-state-option', spec.ref + ' · ' + spec.name);
      a.href = statePage + '?layar=' + key;
      if (key === current) a.setAttribute('aria-current', 'true');
      a.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        values = {};
        closePanel();
        go(key, true, event.detail === 0);
      });
      list.append(a);
    }
  } else {
    const instructions = {
      login: 'Isi ID akun dan kata sandi. Setelah klik Masuk, gunakan kode autentikator.',
      error: 'Coba lagi dengan ID akun dan kata sandi demo.',
      mfa: 'Masukkan kode autentikator 123456, lalu klik Verifikasi.',
      recover: 'Isi NIM dengan 24123456, lalu klik Kirim kode WhatsApp.',
      otp: 'Masukkan kode WhatsApp 654321, lalu klik Verifikasi kode.',
      reset: 'Contoh kata sandi baru: ' + recoveryPassword + '. Isi nilai yang sama di kedua kolom.',
      done: 'Kembali ke halaman masuk dan gunakan kata sandi yang baru disimpan.',
      signed: 'Verifikasi berhasil. Klik Buka UII Gateway untuk mengakhiri simulasi.'
    };
    const info = make('dl', 'gateway-demo-data');
    for (const [name, example] of [
      ['ID akun / NIM', account],
      ['Kata sandi demo', password === startPassword ? startPassword : 'Sandi yang baru disimpan'],
      ['OTP masuk · autentikator', codes.authenticator],
      ['OTP pemulihan · WhatsApp', codes.whatsapp]
    ]) info.append(make('dt', '', name), make('dd', '', example));
    list.append(make('p', 'gateway-demo-instruction', instructions[current]), info);
  }
  if (screens[current].fields) {
    const fill = make('button', 'demo-option gateway-state-option', 'Isi data contoh untuk layar ini');
    fill.type = 'button';
    fill.addEventListener('click', fillExample);
    list.append(fill);
  }
  const previewKey = explorer ? '&layar=' + current : '';
  const cleanLink = make('a', 'demo-option gateway-state-option', 'Lihat tanpa kontrol demo');
  cleanLink.href = (explorer ? statePage : portal) + '?bersih=1' + previewKey;
  list.append(cleanLink);
}

document.body.classList.add('gateway-page');
demoToggle.querySelector('span').textContent = explorer ? 'State Gateway' : 'ID & OTP demo';
demoToggle.prepend(icon(explorer ? 'layers' : 'note'));
restart.prepend(icon('restart'));
mountDemoLinks([[explorer ? portal : statePage, explorer ? 'Portal Gateway' : 'State Gateway'], [sitePath('/'), 'PMB']]);
panel.querySelector('h2').textContent = explorer ? 'State Gateway' : 'ID, sandi, dan OTP demo';
panel.querySelector('.demo-description').textContent = explorer
  ? 'Pilih kondisi layar untuk ditinjau.'
  : 'Gunakan akun contoh ini. Kedua kode sudah tersedia di bawah.';
const close = iconButton('close', 'Tutup panel demo');
panel.querySelector('header').append(close);
close.addEventListener('click', () => { closePanel(); demoToggle.focus(); });
demoToggle.addEventListener('click', event => { if (panel.hidden) openPanel(event); else closePanel(); });
restart.addEventListener('click', event => {
  password = startPassword;
  values = {};
  dismissNotice();
  closePanel();
  go('login', true, event.detail === 0);
});
document.querySelector('#restart-description').textContent = 'Mulai kembali alur Gateway dan pulihkan data contoh.';
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !panel.hidden) { closePanel(); demoToggle.focus(); }
});
document.addEventListener('pointerdown', event => {
  if (!panel.hidden && !panel.contains(event.target) && !demoToggle.contains(event.target)) closePanel();
});
document.addEventListener('focusin', event => {
  if (!panel.hidden && !panel.contains(event.target) && event.target !== demoToggle) closePanel();
});

if (clean) toolBar.hidden = true;
render();
updatePanel();
if (explorer && !clean && !selected) openPanel();
