import { icon, iconButton } from './controls.js';
import { demoOffer, reportTrack, usesCbtFlow } from './registrations.js';

export const demoFlows = {
  pbt: { track: demoOffer.track, label: demoOffer.track, selection: 'exam' },
  rapor: { track: reportTrack, label: reportTrack, selection: 'report' },
  'pbt-documents': { track: demoOffer.track, label: 'PBT · Verifikasi berkas', selection: 'upload' },
  'rapor-documents': { track: reportTrack, label: 'Rapor Umum · Verifikasi berkas', selection: 'upload' }
};

export function demoFlowFor(record) {
  if (record.offer.track === reportTrack) return record.legacyUpload ? 'rapor-documents' : 'rapor';
  return usesCbtFlow(record) ? 'pbt' : 'pbt-documents';
}

const groups = [
  ['Pendaftaran dan pembayaran', null, [
    ['form', 'Isi formulir pendaftaran'],
    ['draft', 'Ringkasan draf'],
    ['bill', 'Ringkasan tagihan', 'bill'],
    ['pay', 'Menunggu pembayaran formulir', 'bill'],
    ['pay-confirmed', 'Pembayaran formulir terkonfirmasi', 'paid', 'pay'],
    ['bill-paid', 'Ringkasan pembayaran lunas', 'paid', 'bill', {}, ['report', 'upload']]
  ]],
  ['Ujian PBT', ['exam'], [
    ['exam', 'Persiapan ujian', 'paid', 'bill'],
    ['exam-ticket', 'Kartu ujian', 'paid', 'exam'],
    ['exam-completed', 'Menunggu hasil seleksi (daring)', 'paid', 'bill',
      { exam: { mode: 'online', session: 'online-morning', completed: true } }],
    ['exam-documents-completed', 'Menunggu hasil seleksi', 'waiting', 'waiting',
      { exam: { completed: true } }, ['pbt-documents']]
  ]],
  ['Data rapor', ['report'], [
    ['report-card', 'Isi nilai dan unggah berkas rapor', 'paid']
  ]],
  ['Unggah dokumen', ['upload'], [
    ['upload', 'Unggah berkas', 'paid'],
    ['upload-ready', 'Berkas dipilih', 'paid', 'upload', { photoReady: true }],
    ['review', 'Tinjau dan kirim berkas', 'paid', 'review', { photoReady: true }]
  ]],
  ['Verifikasi berkas', ['report', 'upload'], [
    ['waiting', 'Menunggu verifikasi', 'waiting'],
    ['revision', 'Perlu revisi', 'revision'],
    ['report-revision', 'Perbaiki data rapor', 'revision', 'report-card', {}, ['report']],
    ['replace', 'Ganti dokumen', 'revision', 'replace', {}, ['upload']],
    ['replacement-ready', 'Berkas revisi dipilih', 'revision', 'replace', { replacementReady: true }, ['upload']],
    ['review-revision', 'Tinjau revisi', 'revision', 'review-revision', { replacementReady: true }, ['upload']],
    ['waiting-revised', 'Menunggu verifikasi ulang', 'waiting', 'waiting', { revised: true }]
  ]],
  ['Hasil seleksi', null, [
    ['accepted', 'Diterima', 'accepted'],
    ['declined', 'Tidak diterima', 'declined'],
    ['recommended', 'Tidak diterima · Ada rekomendasi', 'declined', 'declined', {}, ['exam']],
    ['result-letter', 'Surat hasil seleksi', 'accepted', 'result-letter', {}, ['exam']],
    ['letter', 'Surat penerimaan', 'accepted', 'letter', {}, ['report', 'upload']]
  ]],
  ['Daftar ulang', null, [
    ['enrollment', 'Tagihan daftar ulang', 'accepted'],
    ['enrollment-paid', 'Lunas · Akses Gateway', 'accepted', 'enrollment', { enrollment: { paid: true } }]
  ]],
  ['Pendaftaran saya dan undur diri', null, [
    ['registrations', 'Beberapa pendaftaran'],
    ['withdrawals', 'Daftar pengunduran diri', 'accepted'],
    ['withdrawal', 'Ajukan undur diri', 'accepted'],
    ['withdrawal-submitted', 'Pengunduran diri diajukan', 'accepted', 'withdrawal']
  ]]
].map(([name, selection, entries]) => [name, entries.map(([id, label, phase = 'draft', route = id, patch = {}, availableFor = selection]) =>
  ({ id, label, route, patch: { phase, ...patch }, availableFor }))]);

export const demoStates = new Map(groups.flatMap(([, entries]) => entries.map(spec => [spec.id, spec])));
export const demoAvailable = (spec, flow) => !spec.availableFor ||
  spec.availableFor.includes(flow) || spec.availableFor.includes(demoFlows[flow].selection);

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

export function mountDemoControls({ active, activeFlow, context, onSelect, onExit }) {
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
  const flowPicker = document.createElement('div');
  flowPicker.className = 'demo-flow-picker';
  flowPicker.setAttribute('role', 'group');
  flowPicker.setAttribute('aria-label', 'Pilih jalur demo');
  const flowButtons = new Map(['pbt', 'rapor'].map(flow => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.slot = 'button';
    button.textContent = demoFlows[flow].label;
    button.addEventListener('click', () => {
      selectedFlow = flow;
      renderOptions(flow);
    });
    flowPicker.append(button);
    return [flow, button];
  }));
  list.before(flowPicker);
  let selectedFlow;

  function renderOptions(flow) {
    const current = activeFlow === flow ? active : null;
    info.textContent = current ? demoFlows[flow].label + ' · Pratinjau ' + current.label
      : demoFlows[flow].label + ' · Uji state tanpa mengubah progres pendaftaran.';
    for (const [value, button] of flowButtons) {
      button.dataset.variant = flow === value ? 'default' : 'outline';
      button.setAttribute('aria-pressed', String(flow === value));
    }
    list.replaceChildren();
    list.scrollTop = 0;
    for (const [name, entries] of groups) {
      const visible = entries.filter(spec => demoAvailable(spec, flow));
      if (!visible.length) continue;
      const group = document.createElement('details');
      group.className = 'demo-group';
      group.open = current ? visible.includes(current) : !list.childElementCount;
      const heading = document.createElement('summary');
      heading.textContent = name;
      const options = document.createElement('div');
      options.className = 'demo-options';
      for (const spec of visible) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'demo-option';
        button.textContent = spec.label;
        if (current === spec) button.setAttribute('aria-current', 'true');
        button.addEventListener('click', () => onSelect(spec, flow));
        options.append(button);
      }
      group.append(heading, options);
      list.append(group);
    }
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
    const current = context();
    flowPicker.hidden = Boolean(current.flow);
    renderOptions(current.flow ?? selectedFlow ?? current.preferred ?? 'pbt');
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
