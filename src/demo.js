import { icon, iconButton } from './controls.js';

const sections = [
  ['Verifikasi dan hasil', [
    ['waiting', 'Menunggu verifikasi', 'waiting'],
    ['revision', 'Perlu revisi', 'revision'],
    ['replace', 'Ganti dokumen', 'revision'],
    ['review-revision', 'Tinjau revisi', 'revision'],
    ['waiting-revised', 'Menunggu verifikasi ulang', 'waiting', 'waiting', { revised: true }],
    ['accepted', 'Hasil seleksi · Diterima', 'accepted'],
    ['declined', 'Hasil seleksi · Tidak diterima', 'declined'],
    ['letter', 'Surat penerimaan', 'accepted'],
    ['withdrawals', 'Undur diri · Beberapa pendaftaran']
  ]],
  ['Katalog dan bantuan', [
    ['catalog', 'Katalog program studi'],
    ['detail', 'Detail program studi'],
    ['s1', 'Hasil filter S1'],
    ['s2', 'Hasil filter S2'],
    ['s3', 'Hasil filter S3'],
    ['public-help', 'Panduan publik'],
    ['help', 'Bantuan portal'],
    ['filter', 'Filter mobile · Semua'],
    ['filter-s1', 'Filter mobile · S1'],
    ['filter-s2', 'Filter mobile · S2'],
    ['filter-s3', 'Filter mobile · S3']
  ]],
  ['Akun dan pembayaran', [
    ['registrations', 'Beberapa pendaftaran'],
    ['login', 'Masuk dengan NIU'],
    ['create', 'Buat akun NIU'],
    ['niu', 'NIU berhasil dibuat'],
    ['form', 'Formulir pendaftaran'],
    ['draft', 'Ringkasan draf'],
    ['pay', 'Pembayaran formulir', 'bill'],
    ['pay-confirmed', 'Pembayaran terkonfirmasi', 'paid', 'pay'],
    ['bill', 'Ringkasan tagihan', 'bill'],
    ['bill-paid', 'Ringkasan pembayaran lunas', 'paid', 'bill']
  ]],
  ['Unggah dan kirim berkas', [
    ['upload', 'Unggah berkas', 'paid'],
    ['upload-ready', 'Berkas dipilih', 'paid', 'upload', { photoReady: true }],
    ['review', 'Tinjau dan kirim berkas', 'paid'],
    ['sent', 'Dokumen terkirim', 'waiting'],
    ['replacement-ready', 'Berkas revisi dipilih', 'revision', 'replace', { replacementReady: true }]
  ]],
  ['Menu mobile', [
    ['menu-public', 'Menu publik'],
    ['menu-detail', 'Menu detail program'],
    ['menu-form', 'Menu formulir'],
    ['menu-draft', 'Menu ringkasan draf'],
    ['menu-pay', 'Menu tagihan', 'bill'],
    ['menu-upload', 'Menu sebelum pengiriman', 'paid'],
    ['menu-sent', 'Menu setelah pengiriman', 'waiting'],
    ['menu-revision', 'Menu saat perlu revisi', 'revision']
  ]]
];

export const demoStates = new Map(sections.flatMap(([, entries]) =>
  entries.map(([id, label, phase = 'draft', route = id, patch = {}]) => [id, { id, label, route, patch: { phase, ...patch } }])
));

export function mountDemoLinks(links) {
  const tools = document.querySelector('.demo-tools');
  const navigation = document.querySelector('.demo-navigation');
  for (const [href, label] of links) {
    const link = document.createElement('a');
    link.href = href;
    link.textContent = label;
    link.className = 'restart-demo action-feedback demo-link';
    tools.append(link);
    const panelLink = link.cloneNode(true);
    panelLink.className = 'demo-option demo-link';
    navigation.append(panelLink);
  }
}

export function mountDemoControls({ active, onSelect, onExit }) {
  const toggle = document.querySelector('#demo-toggle');
  const panel = document.querySelector('#demo-panel');
  const closeButton = iconButton('close', 'Tutup daftar state');
  const list = panel.querySelector('.demo-list');
  const info = panel.querySelector('.demo-description');
  const exit = panel.querySelector('.demo-exit');
  const restart = document.querySelector('#restart-demo');
  const mobileRestart = restart.cloneNode(true);
  mobileRestart.removeAttribute('id');
  mobileRestart.className = 'demo-option demo-restart-mobile';
  mobileRestart.addEventListener('click', () => restart.click());

  toggle.prepend(icon('layers'));
  panel.querySelector('.demo-panel-header').append(closeButton);
  panel.querySelector('.demo-navigation').append(mobileRestart);
  exit.hidden = !active;
  info.textContent = active ? 'Pratinjau dimulai dari ' + active.label + '.' : 'Buka state untuk diuji tanpa mengubah progres pendaftaran.';
  for (const [name, entries] of sections) {
    const group = document.createElement('details');
    group.className = 'demo-group';
    group.open = active ? entries.some(([id]) => id === active.id) : name === sections[0][0];
    const heading = document.createElement('summary');
    heading.textContent = name;
    const options = document.createElement('div');
    options.className = 'demo-options';
    for (const [id] of entries) {
      const spec = demoStates.get(id);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'demo-option';
      button.textContent = spec.label;
      if (active?.id === id) button.setAttribute('aria-current', 'true');
      button.addEventListener('click', () => onSelect(spec));
      options.append(button);
    }
    group.append(heading, options);
    list.append(group);
  }

  function close({ focus = false } = {}) {
    if (panel.hidden) return;
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    if (focus) toggle.focus({ preventScroll: true });
  }

  toggle.addEventListener('click', event => {
    if (!panel.hidden) { close(); return; }
    panel.toggleAttribute('data-keyboard', event.detail === 0);
    panel.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    closeButton.focus({ preventScroll: true });
  });
  closeButton.addEventListener('click', () => close({ focus: true }));
  exit.addEventListener('click', onExit);
  document.addEventListener('pointerdown', event => {
    if (!panel.contains(event.target) && !toggle.contains(event.target)) close();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden && panel.contains(document.activeElement)) {
      event.preventDefault();
      close({ focus: true });
    }
  });
  document.addEventListener('focusin', event => {
    if (!panel.contains(event.target) && !toggle.contains(event.target)) close();
  });
}
