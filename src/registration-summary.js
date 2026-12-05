import { icon } from './controls.js';
import { examSchedule } from './exam-scheduling.js';
import { activeCbtRecommendation, cbtStatus, registrationStatus, reportTrack, usesCbtFlow, usesExamSelection, usesReportSelection } from './registrations.js';

const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });

export function markRegistrationActivity(record, event) {
  record.activityDates = { ...record.activityDates, [event]: new Date().toISOString() };
}

function summaryCard(title, label, className) {
  const section = document.createElement('section');
  section.className = 'registration-summary-card ' + className;
  section.dataset.layer = label;
  section.dataset.slot = 'card';
  const heading = document.createElement('h2');
  heading.textContent = title;
  heading.id = className + '-title';
  section.setAttribute('aria-labelledby', heading.id);
  section.append(heading);
  return section;
}

function progressFor(record) {
  const { phase } = record;
  if (phase === 'accepted' || phase === 'declined') return 5;
  if (cbtStatus(record)) return record.exam?.completedAt ? 4 : 3;
  return { draft: 1, bill: 2, paid: 3, waiting: 4, revision: 3 }[phase];
}

export function showRegistrationProgress(stage, record, { previous, motion, insert }) {
  const original = stage.querySelector('[data-layer="Registration progress"]');
  const main = stage.querySelector('[data-layer="Main content"], [data-layer="Main"]');
  if (!original && (!insert || !main)) return;
  const active = progressFor(record);
  if (!active) return;
  const pbt = usesCbtFlow(record);
  const report = record.offer.track === reportTrack && !record.legacyUpload;
  const labels = ['Formulir', 'Data diri', pbt ? 'Ujian' : report ? 'Rapor' : 'Berkas', pbt ? 'Hasil seleksi' : 'Verifikasi'];
  const card = summaryCard('Progres pendaftaran', 'Registration progress', 'registration-progress');
  const header = document.createElement('header');
  const status = document.createElement('p');
  status.dataset.slot = 'field-description';
  status.textContent = activeCbtRecommendation(record) ? 'Tidak diterima dengan rekomendasi' : registrationStatus(record)?.[0];
  header.append(card.firstElementChild, status);
  const steps = document.createElement('div');
  steps.className = 'registration-progress-steps';
  steps.dataset.layer = 'Steps';
  steps.setAttribute('role', 'list');
  steps.setAttribute('aria-label', 'Tahap pendaftaran');
  for (const [offset, label] of labels.entries()) {
    const index = offset + 1;
    if (offset) {
      const connector = document.createElement('span');
      connector.className = 'registration-progress-connector';
      connector.setAttribute('aria-hidden', 'true');
      connector.toggleAttribute('data-complete', index <= active);
      if (motion && previous && offset >= previous && offset < active) {
        connector.style.setProperty('--step-fill', 'var(--primary)');
        connector.setAttribute('data-advancing', '');
      }
      steps.append(connector);
    }
    const step = document.createElement('div');
    step.className = 'registration-progress-step';
    step.dataset.layer = 'Step ' + index;
    step.setAttribute('role', 'listitem');
    step.toggleAttribute('data-reached', index <= active);
    if (index === active) step.setAttribute('aria-current', 'step');
    const marker = document.createElement('span');
    marker.className = 'registration-progress-marker';
    marker.setAttribute('aria-hidden', 'true');
    marker.append(index < active ? icon('check') : String(index));
    step.append(marker, label);
    if (index !== active) {
      const hint = document.createElement('span');
      hint.className = 'sr-only';
      hint.textContent = index < active ? 'Selesai' : 'Belum dimulai';
      step.append(hint);
    }
    steps.append(step);
  }
  card.dataset.activeStep = active;
  card.append(header, steps);
  if (original) original.replaceWith(card);
  else {
    const welcome = main.querySelector('[data-layer="Welcome"], [data-layer="Section heading"]');
    if (welcome) welcome.after(card);
    else main.prepend(card);
  }
}

function activityFor(record) {
  const { phase, exam, enrollment, reportCard, withdrawal, activityDates: dates = {} } = record;
  const events = [['note', 'Draf pendaftaran dibuat', dates.created]];
  const complete = phase === 'accepted' || phase === 'declined';
  const report = usesReportSelection(record) || (record.offer.track === reportTrack && !record.legacyUpload);
  if (phase !== 'draft') events.push(['note', 'Tagihan formulir dibuat', dates.billed, phase === 'bill' ? 'Menunggu pembayaran.' : null]);
  if (phase !== 'draft' && phase !== 'bill') events.push(['wallet', 'Pembayaran formulir berhasil', dates.paid]);
  if (usesExamSelection(record) && !['draft', 'bill'].includes(phase)) {
    const session = examSchedule(record);
    if (session) events.push(['calendar', 'Jadwal ujian dikonfirmasi', dates.paid, session.schedule + ' · ' + session.label, 'Jadwal ujian']);
  }
  const submitted = record.documentsSubmitted !== false && !usesCbtFlow(record) &&
    (phase === 'waiting' || phase === 'revision' || complete);
  if (submitted) {
    events.push(['upload', report ? 'Data rapor dikirim' : 'Berkas pendaftaran dikirim',
      dates.submitted ?? (!record.revised ? reportCard?.submittedAt : null)]);
    if (record.revised) events.push(['upload', report ? 'Revisi rapor dikirim' : 'Revisi berkas dikirim',
      dates.resubmitted ?? reportCard?.submittedAt]);
  }
  if (exam?.completedAt && !['draft', 'bill'].includes(phase)) {
    events.push(['check', 'Ujian selesai', exam.completedAt, complete ? null : 'Menunggu pengumuman hasil seleksi.']);
  }
  if (phase === 'paid' && !cbtStatus(record)) {
    if (report) events.push(['note', 'Pengisian data rapor dibuka', dates.paid]);
    else events.push(['upload', record.photoReady ? 'Dokumen siap dikirim' : 'Unggah dokumen dibuka',
      record.photoReady ? dates.documentsReady : dates.paid]);
  }
  if (phase === 'waiting' && !cbtStatus(record)) {
    const submittedAt = record.revised ? dates.resubmitted ?? reportCard?.submittedAt : dates.submitted ?? reportCard?.submittedAt;
    events.push(['clock', record.revised ? 'Menunggu verifikasi ulang' : 'Menunggu verifikasi', submittedAt]);
  }
  if (phase === 'revision') {
    events.push(['circleAlert', report ? 'Data rapor perlu direvisi' : 'Berkas perlu direvisi', null]);
    if (record.replacementReady) events.push(['upload', 'Berkas pengganti dipilih', dates.replacementSelected]);
  }
  if (complete) {
    const recommendation = activeCbtRecommendation(record);
    if (dates.recommendationAccepted) {
      events.push(['graduationCap', 'Hasil seleksi diumumkan · Tidak diterima dengan rekomendasi', dates.decided]);
      events.push(['graduationCap', 'Rekomendasi program studi diterima', dates.recommendationAccepted]);
    } else {
      const title = phase === 'accepted' ? 'Hasil seleksi diumumkan · Diterima'
        : recommendation ? 'Hasil seleksi diumumkan · Tidak diterima dengan rekomendasi' : 'Hasil seleksi diumumkan · Tidak diterima';
      events.push(['graduationCap', title, dates.decided]);
    }
  }
  if (enrollment?.paid) events.push(['wallet', 'Pembayaran daftar ulang berhasil', dates.enrollmentPaid]);
  if (enrollment?.gatewayReady) events.push(['shieldCheck', 'Akun Gateway terverifikasi', dates.gatewayVerified]);
  if (enrollment?.submittedAt) events.push(['upload', 'Data daftar ulang dikirim', enrollment.submittedAt, 'Menunggu verifikasi data registrasi.']);
  if (withdrawal) events.push(['note', 'Pengunduran diri diajukan', withdrawal.submittedAt]);
  return events.reverse();
}

export function showRegistrationActivity(stage, record, { simulated }) {
  const original = stage.querySelector('[data-layer="Registration timeline"]');
  const main = stage.querySelector('[data-layer="Main content"], [data-layer="Main"]');
  if (!original && !main) return;
  const card = summaryCard('Aktivitas terbaru', 'Registration timeline', 'registration-activity');
  const list = document.createElement('ol');
  list.setAttribute('role', 'list');
  const observed = Date.parse(record.activityDates.observed);
  let simulationTime = observed;
  for (const [glyph, title, date, description, detailLabel] of activityFor(record)) {
    const item = document.createElement('li');
    const symbol = document.createElement('span');
    symbol.className = 'registration-activity-icon';
    symbol.append(icon(glyph));
    const content = document.createElement('div');
    const label = document.createElement('p');
    label.className = 'registration-activity-label';
    label.textContent = title;
    content.append(label);
    const metadata = document.createElement('div');
    metadata.className = 'registration-activity-meta';
    metadata.dataset.slot = 'field-description';
    const timestamp = Date.parse(date);
    const recorded = Number.isFinite(timestamp);
    const value = new Date(recorded ? timestamp : simulated ? simulationTime : observed);
    if (simulated) simulationTime = value.getTime() - 60_000;
    const time = document.createElement('time');
    time.dateTime = value.toISOString();
    const prefix = recorded ? '' : simulated ? 'Waktu simulasi ' : 'Dicatat pada ';
    time.textContent = prefix + dateFormat.format(value) + ' WIB';
    metadata.append(time);
    if (description) {
      const separator = document.createElement('span');
      separator.className = 'registration-activity-separator';
      separator.setAttribute('aria-hidden', 'true');
      separator.textContent = '·';
      const detail = document.createElement('span');
      detail.className = 'registration-activity-detail';
      if (detailLabel) {
        const marker = document.createElement('strong');
        marker.textContent = detailLabel;
        detail.append(marker, ' ');
      }
      detail.append(description);
      metadata.append(separator, detail);
    }
    content.append(metadata);
    item.append(symbol, content);
    list.append(item);
  }
  card.append(list);
  if (original) original.replaceWith(card);
  else main.append(card);
}
