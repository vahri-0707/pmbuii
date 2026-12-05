import { icon, iconButton } from './controls.js';
import { documentKind } from './document-preview.js';
import { allowsMotion } from './feedback.js';
import { activeCbtRecommendation, cbtStatus, registrationPaymentTask, usesCbtFlow, usesExamSelection, usesReportSelection } from './registrations.js';

const paymentNextSteps = {
  waiting: ['Pantau verifikasi dokumen', 'Tim PMB sedang memeriksa berkas yang sudah kamu kirim.'],
  revision: ['Periksa dokumen yang perlu direvisi', 'Buka ringkasan untuk melihat catatan tim PMB dan mengganti berkas yang ditolak.'],
  accepted: ['Lanjutkan daftar ulang', 'Buka hasil seleksi untuk melihat panduan daftar ulang dan surat penerimaan.'],
  declined: ['Tinjau hasil seleksi', 'Buka ringkasan untuk membaca hasil seleksi dan melihat pilihan jalur lain.']
};

export function wirePaymentConfirmation(stage, { record, applicant, method, invoiceNumber }) {
  const original = stage.querySelector('[data-layer="Virtual account instructions"]');
  const action = original?.querySelector('[data-layer="Action / Cek status pembayaran"]');
  if (!action) return;

  const invoice = stage.querySelector('[data-layer="Order detail"] [data-layer="Nomor tagihan"]:not(.text)');
  const amount = original.querySelector('[data-layer="Amount"] > .text:last-child').textContent;
  const receipt = document.createElement('section');
  receipt.className = 'payment-receipt';
  receipt.dataset.slot = 'card';
  receipt.setAttribute('aria-labelledby', 'payment-receipt-title');
  receipt.innerHTML = `
    <header class="payment-receipt-header" data-slot="card-header">
      <div class="card-heading-copy">
        <h2 id="payment-receipt-title" data-slot="card-title">Bukti pembayaran</h2>
        <p data-slot="card-description">Biaya formulir pendaftaran</p>
      </div>
      <span class="payment-receipt-status" data-slot="badge" data-variant="success">Lunas</span>
    </header>
    <dl class="payment-receipt-details" data-slot="card-content"></dl>
    <footer data-slot="card-footer">
      <div class="payment-receipt-amount">
        <p>Total dibayar</p>
        <strong></strong>
      </div>
    </footer>
  `;
  receipt.querySelector('.payment-receipt-status').prepend(icon('check'));
  receipt.querySelector('strong').textContent = amount;
  const details = receipt.querySelector('dl');
  for (const [label, value] of [
    ['Nomor tagihan', invoiceNumber],
    ['Nama pendaftar', applicant],
    ['Metode pembayaran', method.receipt]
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
  next.dataset.slot = 'card';
  next.setAttribute('aria-labelledby', 'payment-next-title');
  next.innerHTML = `
    <div class="payment-next-copy" data-slot="card-header">
      <p class="payment-next-label" data-slot="overline">Langkah berikutnya</p>
      <h2 id="payment-next-title" data-slot="card-title"></h2>
      <p class="payment-next-description" data-slot="card-description"></p>
    </div>
  `;
  const exam = cbtStatus(record);
  const task = record.phase === 'paid' ? registrationPaymentTask(record) : null;
  const [title, description] = exam ? [exam.label, exam.description]
    : task ? [task.title, task.description] : paymentNextSteps[record.phase];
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

function summaryNotice(record) {
  const { phase, enrollment, withdrawal, revised } = record;
  if (withdrawal) return {
    title: 'Pengunduran diri diajukan', description: 'Pantau status pengajuan pengunduran diri di Portal PMB.',
    variant: 'warning', glyph: 'clock', action: ['withdrawal', 'Lihat pengajuan']
  };
  if (phase === 'accepted') {
    const letter = usesCbtFlow(record) ? 'surat hasil' : 'surat penerimaan';
    const description = enrollment?.submittedAt ? 'Pantau verifikasi data registrasi di halaman Daftar ulang.'
      : enrollment?.gatewayReady ? 'Buka UII Personal melalui halaman Daftar ulang untuk mengisi data registrasi.'
        : enrollment?.paid ? 'Buka halaman Daftar ulang untuk memverifikasi akun di Gateway demo.'
          : `Buka ${letter}, lalu lanjutkan ke Daftar ulang untuk melihat tagihan biaya pendidikan.`;
    return { title: 'Diterima', description, variant: 'success', glyph: 'check' };
  }
  if (phase === 'declined') {
    if (activeCbtRecommendation(record)) return {
      title: 'Tidak diterima dengan rekomendasi',
      description: 'Baca surat hasil, lalu pilih dan konfirmasi satu program studi rekomendasi sebelum tenggat.',
      variant: 'warning', glyph: 'circleAlert'
    };
    const description = usesCbtFlow(record) ? 'Baca surat hasil seleksi. Kamu bisa mencari jalur atau gelombang lain yang masih dibuka.'
      : 'Kamu bisa melihat pilihan jalur atau gelombang lain yang masih dibuka.';
    return { title: 'Tidak diterima', description, variant: 'destructive', glyph: 'circleAlert' };
  }
  if (phase === 'revision') {
    const report = usesReportSelection(record);
    return {
      title: '1 dokumen perlu diperbaiki.',
      description: (report ? 'Periksa nilai dan berkas rapor.' : 'Ijazah atau surat keterangan lulus kurang jelas.') +
        ' Kirim revisi sebelum 20 November 2026, 23.59 WIB.',
      variant: 'warning', glyph: 'triangleAlert',
      action: report ? ['report-card', 'Perbaiki rapor'] : ['replace', 'Perbaiki dokumen']
    };
  }
  const exam = cbtStatus(record);
  if (exam) return { title: exam.label, description: exam.description, glyph: 'clock' };
  if (phase === 'waiting') return {
    title: revised ? 'Menunggu verifikasi ulang' : 'Menunggu verifikasi',
    description: (usesReportSelection(record) ? 'Tim PMB akan memeriksa nilai rapor dan berkas pendaftaranmu.'
      : 'Tim PMB akan memeriksa dokumenmu.') + ' Pantau portal dan email untuk pembaruan berikutnya.',
    glyph: 'clock'
  };
  if (!usesExamSelection(record)) return null;
  if (phase === 'draft') return {
    title: 'Formulir belum lengkap', description: 'Lengkapi formulir dan pilih jadwal ujian untuk membuat tagihan.', glyph: 'note'
  };
  if (phase === 'bill') return {
    title: 'Menunggu pembayaran', description: 'Lunasi tagihan formulir untuk melanjutkan ke tahap seleksi.', glyph: 'wallet'
  };
  const task = registrationPaymentTask(record);
  return { title: task.title, description: task.description, glyph: 'clock' };
}

export function showRegistrationStatusNotice(stage, record, linkForAction) {
  const progress = stage.querySelector('.registration-progress');
  if (!progress) return;
  const notice = summaryNotice(record);
  if (!notice) return;
  const original = progress.parentElement.querySelector(':scope > [data-slot="alert"]');
  const panel = document.createElement('section');
  panel.className = 'registration-status-notice';
  panel.dataset.slot = 'alert';
  panel.dataset.variant = notice.variant ?? 'default';
  panel.setAttribute('aria-labelledby', 'summary-status-notice-title');
  panel.innerHTML = `
    <div class="registration-status-notice-copy">
      <h2 id="summary-status-notice-title" data-slot="alert-title"></h2>
      <p data-slot="alert-description"></p>
    </div>`;
  panel.querySelector('h2').append(icon(notice.glyph), notice.title);
  panel.querySelector('p').textContent = notice.description;
  if (notice.action) {
    const [route, label] = notice.action;
    const link = linkForAction(route);
    link.className = 'web-primary';
    link.append(label, icon('arrowRight'));
    panel.append(link);
  }
  if (original) original.replaceWith(panel);
  else progress.before(panel);
}

export function wirePortalNotifications(stage, record, onNext) {
  const { phase } = record;
  const header = stage.querySelector(':scope > header, .portal-toolbar');
  const anchor = header?.querySelector(':scope > :is([data-layer="Identitas pendaftar"], [data-layer="Buka navigasi"], [data-layer="Tutup menu"])');
  if (!anchor || !('showPopover' in HTMLElement.prototype)) return;

  let notice = portalNotices[phase];
  const exam = cbtStatus(record);
  if (exam && phase === 'waiting') {
    notice = { title: exam.label, message: exam.description, next: ['waiting', exam.action] };
  }
  if (phase === 'paid') {
    const task = registrationPaymentTask(record);
    notice = { title: exam?.label ?? 'Pembayaran formulir lunas', message: task.description, next: [task.route, task.action] };
  }
  if (phase === 'revision' && usesReportSelection(record)) {
    notice = { ...notice, message: 'Data atau berkas rapor perlu diperbaiki.', next: ['report-card', 'Perbaiki rapor'] };
  }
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
  trigger.setAttribute('aria-controls', 'portal-notice');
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

  let keyboardOpen = false;
  trigger.addEventListener('click', event => {
    keyboardOpen = event.detail === 0;
    panel.toggleAttribute('data-motion', allowsMotion(event.detail > 0));
  });
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') panel.removeAttribute('data-motion');
  });
  panel.addEventListener('beforetoggle', event => {
    if (event.newState !== 'open') return;
    const bounds = trigger.getBoundingClientRect();
    panel.style.setProperty('--popover-top', bounds.bottom + 8 + 'px');
    panel.style.setProperty('--popover-right', Math.max(12, innerWidth - bounds.right) + 'px');
  });
  panel.addEventListener('toggle', event => {
    const open = event.newState === 'open';
    trigger.setAttribute('aria-expanded', String(open));
    if (open && keyboardOpen) close.focus({ preventScroll: true });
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

export function showSubmittedDocuments(stage, documents, linkForDocument, { phase, revised, revisionKind, revisedKinds = [revisionKind], separateVerification }) {
  const status = stage.querySelector('[data-layer="Registration status"]');
  const count = status?.querySelector('[data-layer="Document count"]');
  const resultCard = stage.querySelector('[data-layer="Selection result"]');
  const legacyRows = stage.querySelectorAll('[data-layer="Ready to submit"] > [data-layer^="Dokumen / Siap dikirim"]');
  if (!documents.length || !(count || resultCard || legacyRows.length)) return;

  const section = document.createElement('section');
  section.className = 'submitted-documents';
  if (legacyRows.length) {
    section.setAttribute('aria-label', 'Berkas terkirim');
  } else {
    const heading = document.createElement(resultCard ? 'h2' : 'h3');
    heading.id = 'submitted-documents-title';
    heading.textContent = 'Berkas terkirim';
    section.setAttribute('aria-labelledby', heading.id);
    section.append(heading);
  }
  if (separateVerification) {
    const verification = document.createElement('p');
    verification.dataset.slot = 'field-description';
    verification.textContent = revised ? 'Berkas menunggu verifikasi ulang.' : 'Berkas menunggu verifikasi.';
    section.append(verification);
  }
  const list = document.createElement('ul');
  list.setAttribute('role', 'list');
  section.append(list);
  const awaitingRecheck = phase === 'waiting' && revised;
  const showVerification = phase === 'revision' || awaitingRecheck;
  const [revisionTone, revisionLabel] = awaitingRecheck
    ? ['default', 'Menunggu verifikasi ulang']
    : ['warning', 'Perlu revisi'];
  for (const [title, filename] of documents) {
    const item = document.createElement('li');
    const link = linkForDocument(title);
    const copy = document.createElement('div');
    const titleRow = document.createElement('div');
    titleRow.className = 'submitted-document-title';
    const name = document.createElement('strong');
    const detail = document.createElement('span');
    detail.className = 'submitted-document-file';
    name.textContent = title;
    detail.textContent = filename;
    titleRow.append(name);
    copy.append(titleRow, detail);
    const fileIcon = document.createElement('span');
    fileIcon.className = 'submitted-document-icon';
    fileIcon.append(icon('note'));
    link.append(fileIcon, copy);
    if (showVerification) {
      const kind = documentKind(title);
      const flagged = awaitingRecheck ? revisedKinds.includes(kind) : kind === revisionKind;
      const badge = document.createElement('span');
      badge.dataset.slot = 'badge';
      badge.dataset.variant = flagged ? revisionTone : 'success';
      badge.textContent = flagged ? revisionLabel : 'Terverifikasi';
      titleRow.append(badge);
    }
    link.append(icon('chevronRight'));
    item.append(link);
    list.append(item);
  }

  if (count) {
    const result = count.querySelector('[data-layer="Hasil seleksi belum tersedia."]');
    count.replaceWith(section);
    if (result) section.after(result);
    if (phase === 'waiting') {
      status.querySelectorAll(':scope > :is([data-layer="Next action"], [data-layer="Divider"])').forEach(el => el.remove());
    } else if (phase === 'revision') {
      const action = status.querySelector(':scope > [data-layer="Next action"]');
      const deadline = action?.querySelector(':scope > .text');
      if (deadline) {
        deadline.classList.add('revision-status-deadline');
        action.replaceWith(deadline);
      }
    }
  } else if (resultCard) {
    section.dataset.slot = 'card';
    resultCard.after(section);
  } else {
    legacyRows[0].before(section);
    legacyRows.forEach(row => row.remove());
  }
}
