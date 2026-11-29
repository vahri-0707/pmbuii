import { icon, iconButton } from './controls.js';
import { allowsMotion } from './feedback.js';

const paymentNextSteps = {
  paid: ['Unggah dokumen persyaratan', 'Lengkapi berkas, lalu tinjau dan kirim pendaftaran untuk diverifikasi.'],
  waiting: ['Pantau verifikasi dokumen', 'Tim PMB sedang memeriksa berkas yang sudah kamu kirim.'],
  revision: ['Periksa dokumen yang perlu direvisi', 'Buka ringkasan untuk melihat catatan tim PMB dan mengganti berkas yang ditolak.'],
  accepted: ['Lanjutkan daftar ulang', 'Buka hasil seleksi untuk melihat panduan daftar ulang dan surat penerimaan.'],
  declined: ['Tinjau hasil seleksi', 'Buka ringkasan untuk membaca hasil seleksi dan melihat pilihan jalur lain.']
};

export function wirePaymentConfirmation(stage, { phase, applicant }) {
  const original = stage.querySelector('[data-layer="Virtual account instructions"]');
  const action = original?.querySelector('[data-layer="Action / Cek status pembayaran"]');
  if (!action) return;

  const invoice = stage.querySelector('[data-layer="Order detail"] [data-layer="Nomor tagihan"]:not(.text)');
  const amount = original.querySelector('[data-layer="Amount"] > .text:last-child').textContent;
  const bank = original.querySelector('[data-layer="Bank Syariah Indonesia"]').textContent;
  const receipt = document.createElement('section');
  receipt.className = 'payment-receipt';
  receipt.setAttribute('aria-labelledby', 'payment-receipt-title');
  receipt.innerHTML = `
    <div class="payment-receipt-header">
      <div class="payment-receipt-status">
        <span class="payment-receipt-check"></span>
        <div>
          <h2 id="payment-receipt-title">Pembayaran lunas</h2>
          <p>Biaya formulir pendaftaran</p>
        </div>
      </div>
      <div class="payment-receipt-amount">
        <p>Total dibayar</p>
        <strong></strong>
      </div>
    </div>
    <dl class="payment-receipt-details"></dl>
  `;
  receipt.querySelector('.payment-receipt-check').append(icon('check'));
  receipt.querySelector('strong').textContent = amount;
  const details = receipt.querySelector('dl');
  for (const [label, value] of [
    ['Nomor tagihan', invoice?.lastElementChild.textContent || 'INV-2026-00842'],
    ['Nama pendaftar', applicant],
    ['Metode pembayaran', 'Virtual account · ' + bank]
  ]) {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = label;
    description.textContent = value;
    row.append(term, description);
    details.append(row);
  }
  invoice?.remove();

  const next = document.createElement('section');
  next.className = 'payment-next';
  next.setAttribute('aria-labelledby', 'payment-next-title');
  next.innerHTML = `
    <div class="payment-next-copy">
      <p class="payment-next-label">Langkah berikutnya</p>
      <h2 id="payment-next-title"></h2>
      <p class="payment-next-description"></p>
    </div>
  `;
  const [title, description] = paymentNextSteps[phase];
  next.querySelector('h2').textContent = title;
  next.querySelector('.payment-next-description').textContent = description;
  action.style.removeProperty('width');
  next.append(action);

  const panels = document.createElement('div');
  panels.className = 'payment-confirmation';
  panels.append(receipt, next);
  original.replaceWith(panels);
}

const portalNotices = {
  paid: {
    title: 'Pembayaran formulir lunas',
    message: 'Pembayaran sudah tercatat. Kamu bisa melengkapi dokumen persyaratan.',
    next: ['upload', 'Lanjut unggah berkas']
  },
  waiting: {
    title: 'Dokumen sedang diverifikasi',
    message: 'Tim PMB sedang memeriksa berkas yang sudah kamu kirim.',
    next: ['waiting', 'Lihat ringkasan']
  },
  revision: {
    title: 'Dokumen perlu diperbaiki',
    message: 'Ijazah atau surat keterangan lulus kurang jelas.',
    deadline: 'Batas revisi 20 November 2026, 23.59 WIB',
    next: ['replace', 'Perbaiki dokumen']
  },
  accepted: {
    title: 'Hasil seleksi tersedia',
    message: 'Kamu diterima. Lihat surat penerimaan dan langkah daftar ulang.',
    next: ['accepted', 'Lihat hasil seleksi']
  },
  declined: {
    title: 'Hasil seleksi tersedia',
    message: 'Kamu belum diterima pada jalur ini. Lihat hasil seleksi dan pilihan jalur lainnya.',
    next: ['declined', 'Lihat hasil seleksi']
  }
};

export function wirePortalNotifications(stage, phase, onNext) {
  const header = stage.querySelector(':scope > header');
  const anchor = header?.querySelector(':scope > :is([data-layer="Identitas pendaftar"], [data-layer="Buka navigasi"], [data-layer="Tutup menu"])');
  if (!anchor || !('showPopover' in HTMLElement.prototype)) return;

  const notice = portalNotices[phase];
  const trigger = iconButton('bell', 'Notifikasi pendaftaran');
  trigger.classList.add('notification-trigger');
  trigger.title = 'Notifikasi pendaftaran';
  if (phase === 'revision') {
    const badge = document.createElement('span');
    badge.className = 'notification-count';
    badge.textContent = '1';
    badge.setAttribute('aria-hidden', 'true');
    trigger.setAttribute('aria-description', '1 dokumen perlu diperbaiki');
    trigger.append(badge);
  }
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('popovertarget', 'portal-notice');
  header.querySelector(':scope > :is([data-layer="Notifikasi revisi"], [data-layer="Lihat status pendaftaran"])')?.remove();
  const tools = document.createElement('div');
  tools.className = 'portal-header-tools';
  anchor.before(tools);
  tools.append(trigger, anchor);

  const panel = document.createElement('section');
  panel.id = 'portal-notice';
  panel.className = 'revision-notice';
  panel.popover = 'auto';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'portal-notice-title');
  const heading = document.createElement('div');
  heading.className = 'revision-notice-heading';
  const title = document.createElement('h2');
  title.id = 'portal-notice-title';
  title.textContent = notice?.title ?? 'Belum ada notifikasi';
  const close = iconButton('close', 'Tutup notifikasi');
  close.autofocus = true;
  close.setAttribute('popovertarget', panel.id);
  close.setAttribute('popovertargetaction', 'hide');
  heading.append(title, close);

  const message = document.createElement('p');
  message.textContent = notice?.message ?? 'Pembaruan pembayaran, dokumen, dan hasil seleksi akan tampil di sini.';
  panel.append(heading, message);
  if (notice?.deadline) {
    const deadline = document.createElement('p');
    deadline.className = 'revision-deadline';
    deadline.textContent = notice.deadline;
    panel.append(deadline);
  }
  if (notice?.next) {
    const [destination, label] = notice.next;
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'web-primary action-feedback';
    action.append(label, icon('arrowRight'));
    action.addEventListener('click', event => {
      panel.hidePopover();
      onNext(destination, event.detail > 0);
    });
    panel.append(action);
  }
  stage.append(panel);

  trigger.addEventListener('click', event => {
    panel.toggleAttribute('data-motion', allowsMotion(event.detail > 0));
  });
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') panel.removeAttribute('data-motion');
  });
  panel.addEventListener('beforetoggle', event => {
    const open = event.newState === 'open';
    trigger.setAttribute('aria-expanded', String(open));
    if (!open) return;
    const bounds = trigger.getBoundingClientRect();
    panel.style.setProperty('--popover-top', bounds.bottom + 8 + 'px');
    panel.style.insetInlineEnd = Math.max(12, Math.min(innerWidth - bounds.right, innerWidth - 332)) + 'px';
  });
}

export function wireReviewEdit(stage, onEdit) {
  const submit = stage.querySelector('[data-layer="Action / Kirim berkas pendaftaran"]');
  if (!submit) return;
  const edit = document.createElement('button');
  edit.type = 'button';
  edit.className = 'review-edit action-feedback';
  edit.textContent = 'Ubah berkas';
  edit.addEventListener('click', event => onEdit(event.detail > 0));
  const actions = document.createElement('div');
  actions.className = 'review-actions';
  submit.before(actions);
  actions.append(submit, edit);
}
