import { confirmAction } from './confirmation.js';
import { icon, markRequired, selectMenu } from './controls.js';
import { examOptions, examSchedule, examVenue, sessionsFor } from './exam-scheduling.js';
import { activeCbtRecommendation, admittedProgram, canRequestWithdrawal, cbtStatus, enrollmentDeadline, registrationCodes, registrationSummaryRoute, reportDocumentKinds, reportDocumentLabel,
  reportFileExamples, reportGrade, reportSemesters, usesCbtFlow, usesReportSelection, withdrawalStatus } from './registrations.js';
import { programs } from './programs.js';
import { sitePath } from './site-path.js';
import { createFileUpload } from './file-upload.js';
import { createDocumentPreview, documentConfirmationFiles, documentMedia, documentName, documentSelectButton, documentThumbnail, documentViewButton } from './document-preview.js';

const reportSubjects = [
  { id: 'religion', name: 'Agama', note: 'Al-Qur’an dan Hadis, Akidah Akhlak, Fikih, atau SKI', sample: [84, 87] },
  { id: 'indonesian', name: 'Bahasa Indonesia', sample: [86, 88] },
  { id: 'english', name: 'Bahasa Inggris', sample: [82, 85] },
  { id: 'mathematics', name: 'Matematika', sample: [84, 89] }
];
const reportGradeFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
const reportGradePattern = '(?:100(?:[.,]0{1,2})?|[0-9]{1,2}(?:[.,][0-9]{1,2})?)';
const reportRanges = [[0, 100], [10, 100], [0, 10], [0, 4]].map(([min, max]) => ({
  min, max, value: `${min}-${max}`, label: `${min}–${max}`
}));
const reportRangeFor = value => reportRanges.find(range => range.value === value) ?? reportRanges[0];

function button(label, variant = 'default') {
  const element = document.createElement('button');
  element.type = 'button';
  element.dataset.slot = 'button';
  element.dataset.variant = variant;
  element.textContent = label;
  return element;
}

function detailsFor(entries) {
  const details = document.createElement('dl');
  details.className = 'enrollment-details';
  for (const [label, value] of entries) {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = value;
    row.append(term, detail);
    details.append(row);
  }
  return details;
}

export function printSelectionDocument(title, entries) {
  const content = document.createDocumentFragment();
  const heading = document.createElement('h1');
  heading.textContent = title;
  content.append(heading, detailsFor(entries));
  printSelectionContent(content);
}

function printSelectionContent(content) {
  document.querySelector('.selection-print')?.remove();
  const printable = document.createElement('section');
  printable.className = 'selection-print';
  printable.append(content);
  document.body.append(printable);
  window.addEventListener('afterprint', () => printable.remove(), { once: true });
  window.print();
}

function examDetails(session) {
  return [['Jadwal ujian', session.schedule], ['Pola dan lokasi', `${session.label} · ${session.venue}`]];
}

function selectionDocument(record, title, participantDetails, summaryDetails) {
  const ticket = document.createElement('article');
  ticket.className = 'exam-ticket';
  ticket.setAttribute('aria-label', title);
  ticket.innerHTML = `
    <header class="exam-ticket-header">
      <div class="card-heading-copy"><h2></h2><p></p></div>
      <img alt="Universitas Islam Indonesia" width="128" height="44">
    </header>
    <div class="exam-ticket-body">
      <div class="exam-ticket-participant"></div>
      <div class="exam-ticket-session"></div>
    </div>`;
  ticket.querySelector('img').src = sitePath('/assets/7f17c4064f41210d37ab8fe75c1c86772e04dd0a.png');
  ticket.querySelector('header h2').textContent = title;
  ticket.querySelector('header p').textContent = `${record.offer.track} · ${record.offer.wave}`;
  ticket.querySelector('.exam-ticket-participant').append(detailsFor([
    ['Nama peserta', record.applicant.name], ['Nomor pendaftaran', registrationCodes(record).registration], ...participantDetails
  ]));
  ticket.querySelector('.exam-ticket-session').append(detailsFor(summaryDetails));
  return ticket;
}

function examTicket(record, session) {
  const ticket = selectionDocument(record, 'Kartu ujian simulasi', [
    ['Pilihan program studi', record.choices.filter(Boolean).map(slug => programs[slug]?.name).join(' · ')]
  ], examDetails(session));
  const footer = document.createElement('footer');
  footer.className = 'exam-ticket-note';
  const text = document.createElement('span');
  text.textContent = session.mode === 'online'
    ? 'Siapkan kartu ujian dan identitas saat masuk ke ruang ujian daring.' : 'Bawa kartu ujian dan kartu identitas saat sesi ujian.';
  footer.append(icon('circleAlert'), text);
  ticket.append(footer);
  return ticket;
}

function selectionView(stage, title, description) {
  const view = document.createElement('div');
  view.className = 'registration-list selection-view';
  view.innerHTML = `
    <header data-layer="Section heading">
      <div class="portal-section-heading">
        <p data-slot="overline">Seleksi penerimaan</p>
        <h1></h1>
        <p data-slot="page-description"></p>
      </div>
    </header>`;
  view.querySelector('h1').textContent = title;
  view.querySelector('[data-slot="page-description"]').textContent = description;
  stage.querySelector('[data-layer="Main content"], [data-layer="Main"]').replaceChildren(view);
  return view;
}

export function showCbtDocument(stage, record, ticket, portalLink, entries) {
  const title = ticket ? 'Kartu ujian' : 'Surat hasil seleksi';
  const name = record.phase === 'accepted' ? admittedProgram(record)?.name : null;
  const offer = activeCbtRecommendation(record);
  const summary = [
    ['Hasil seleksi', name ? 'Diterima' : offer ? 'Tidak diterima dengan rekomendasi' : 'Tidak diterima'],
    ...(name ? [['Program studi diterima', name]]
      : offer ? [['Batas memilih rekomendasi', recommendationDeadline(offer)],
        ['Proses selanjutnya', 'Buka ringkasan untuk memilih program studi rekomendasi.']]
        : [['Proses selanjutnya', 'Lihat jalur atau gelombang lain yang masih dibuka.']])
  ];
  const description = ticket ? 'Periksa jadwal dan lokasi sebelum mengikuti ujian.' : 'Periksa hasil seleksi untuk pendaftaran ini.';
  const view = selectionView(stage, title, description);
  const card = document.createElement('section');
  card.className = 'enrollment-step exam-ticket-card';
  card.dataset.slot = 'card';
  const preview = ticket ? examTicket(record, examSchedule(record)) : selectionDocument(record, `${title} simulasi`, [
    ['Pilihan program studi', record.choices.filter(Boolean).map(slug => programs[slug]?.name).join(' · ')]
  ], summary);
  if (!ticket) {
    preview.classList.add('selection-result-letter');
    const status = preview.querySelector('.exam-ticket-session dd');
    status.dataset.slot = 'badge';
    status.dataset.variant = name ? 'success' : offer ? 'warning' : 'destructive';
  }
  card.append(preview);
  const actions = document.createElement('footer');
  actions.className = 'exam-actions';
  const back = portalLink(registrationSummaryRoute(record.phase), 'back-cbt-document', entries, record);
  back.dataset.slot = 'button';
  back.dataset.variant = 'outline';
  const mobile = stage.classList.contains('mobile-layout');
  back.textContent = mobile ? 'Kembali' : 'Kembali ke ringkasan';
  const print = button(mobile ? 'Cetak PDF' : 'Cetak / simpan PDF');
  print.addEventListener('click', () => printSelectionContent(preview.cloneNode(true)));
  actions.append(back, print);
  card.append(actions);
  view.append(card);
}

const recommendationDateFormat = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta'
});

function recommendationDeadline(offer) {
  return recommendationDateFormat.format(new Date(offer.expiresAt)) + ' WIB';
}

export function showSelectionResult(stage, record, { portalLink, entries, acceptRecommendation }) {
  const original = stage.querySelector('[data-layer="Selection result"]');
  if (!original) return;
  const admitted = record.phase === 'accepted';
  const exam = usesCbtFlow(record);
  const offer = activeCbtRecommendation(record);
  const status = admitted ? 'Diterima' : offer ? 'Tidak diterima dengan rekomendasi' : 'Tidak diterima';
  const tone = admitted ? 'success' : offer ? 'warning' : 'destructive';
  const card = document.createElement('section');
  card.className = 'selection-result-card';
  card.dataset.slot = 'card';
  card.dataset.layer = original.dataset.layer;
  card.setAttribute('aria-labelledby', 'selection-result-title');
  card.innerHTML = `
    <header class="selection-result-header">
      <div class="selection-result-badges"><span data-slot="badge"></span></div>
      <div class="card-heading-copy">
        <h2 id="selection-result-title" data-slot="card-title"></h2>
        <p data-slot="card-description"></p>
      </div>
    </header>`;
  const badge = card.querySelector('[data-slot="badge"]');
  badge.dataset.variant = tone;
  if (offer) badge.append(icon('circleAlert'));
  badge.append(status);
  card.querySelector('h2').textContent = admitted ? 'Daftar ulang' : offer ? 'Rekomendasi program studi' : 'Pilihan jalur berikutnya';
  card.querySelector('p').textContent = admitted
    ? `Kamu dinyatakan diterima pada program S1 ${admittedProgram(record)?.name} melalui jalur ${record.offer.track}. Lanjutkan dengan daftar ulang sesuai jadwal.`
    : offer ? 'Pilih satu program studi rekomendasi sebelum batas waktu.'
      : 'Seleksi untuk pilihan program studi ini telah selesai. Kamu bisa melihat jalur atau gelombang lain yang masih dibuka.';
  if (admitted || offer) {
    card.append(detailsFor([admitted ? ['Batas daftar ulang', enrollmentDeadline]
      : ['Batas memilih rekomendasi', recommendationDeadline(offer)]]));
  }

  const footer = document.createElement('footer');
  footer.className = 'selection-result-actions';
  const next = document.createElement('div');
  next.className = 'selection-result-next';
  footer.append(next);
  const action = (route, id, label, glyph, primary = false) => {
    const link = portalLink(route, id, entries, record);
    link.className = primary ? 'web-primary' : 'registration-row-action';
    link.dataset.variant = primary ? 'default' : 'outline';
    const symbol = glyph ? icon(glyph) : null;
    if (symbol && glyph !== 'arrowRight') link.append(symbol);
    link.append(label);
    if (symbol && glyph === 'arrowRight') link.append(symbol);
    return link;
  };

  const mobile = stage.classList.contains('mobile-layout');
  if (admitted || exam) {
    const examResult = exam && record.id;
    const letterLabel = examResult ? 'Surat hasil' : mobile ? 'Surat penerimaan' : 'Lihat surat penerimaan';
    next.append(action(examResult ? 'result-letter' : 'letter', 'view-result-letter', letterLabel, 'note'));
  }
  if (admitted && !record.withdrawal) {
    if (record.id) {
      const enrollmentLabel = record.enrollment?.submittedAt
        ? mobile ? 'Status daftar ulang' : 'Lihat status daftar ulang'
        : 'Daftar ulang';
      next.append(action('enrollment', 'result-enrollment', enrollmentLabel, 'arrowRight', true));
    } else {
      const link = document.createElement('a');
      link.href = 'https://pmb.uii.ac.id/registrasi/';
      link.className = 'web-primary';
      link.textContent = 'Lihat panduan daftar ulang';
      next.append(link);
    }
  }
  if (admitted && (record.withdrawal || canRequestWithdrawal(record))) {
    const [withdrawal, variant, route, label] = withdrawalStatus(record);
    const link = action(route, 'withdrawal-from-result', label);
    link.className = 'selection-result-withdrawal';
    footer.prepend(link);
    if (record.withdrawal) {
      const tag = document.createElement('span');
      tag.dataset.slot = 'badge';
      tag.dataset.variant = variant;
      tag.textContent = withdrawal;
      badge.parentElement.append(tag);
    }
  }
  if (!admitted && !offer) {
    if (!exam) {
      const contact = document.createElement('a');
      contact.href = 'https://pmb.uii.ac.id/kontak/';
      contact.className = 'registration-row-action';
      contact.dataset.variant = 'outline';
      contact.textContent = 'Hubungi tim PMB';
      next.append(contact);
    }
    next.append(action('portal-catalog', 'other-admission-tracks', 'Cari jalur lain', 'arrowRight', true));
  }
  if (offer) {
    const form = document.createElement('form');
    form.className = 'selection-form';
    const field = document.createElement('div');
    field.className = 'program-choice-row';
    field.dataset.slot = 'field';
    field.innerHTML = '<label data-slot="field-label" for="cbt-recommendation">Program studi rekomendasi</label>';
    markRequired(field.querySelector('label'));
    const submit = button('Terima rekomendasi');
    submit.type = 'submit';
    submit.disabled = true;
    let recommendation = '';
    const select = selectionChoice(field, {
      name: 'cbt-recommendation', label: 'Program studi rekomendasi', value: '', placeholder: 'Pilih program studi',
      options: offer.programs.map(slug => ({ value: slug, label: programs[slug].name }))
    }, value => { recommendation = value; submit.disabled = false; });
    select.id = 'cbt-recommendation';
    select.setAttribute('aria-required', 'true');
    next.append(submit);
    form.append(field, footer);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const program = recommendation;
      if (!program) return;
      const confirmed = await confirmAction({
        title: 'Terima rekomendasi program studi?',
        description: 'Pilihan ini akan menjadi program studi penerimaanmu.',
        details: [['Program studi', programs[program].name]], confirm: 'Terima rekomendasi'
      });
      if (confirmed && form.isConnected) acceptRecommendation(program);
    });
    card.append(form);
  } else card.append(footer);
  original.replaceWith(card);
}

function examFields(record, save) {
  const fields = document.createElement('div');
  fields.className = 'program-choice-fields';
  fields.dataset.slot = 'field-group';
  fields.innerHTML = `
    <div id="exam-mode-field" class="program-choice-row" data-slot="field">
      <label for="exam-mode" data-slot="field-label">Pola seleksi</label>
      <div data-layer="Input control" class="program-choice-trigger"><span class="copy"></span></div>
    </div>
    <div id="exam-session-field" class="program-choice-row" data-slot="field">
      <label for="exam-session" data-slot="field-label">Tanggal dan sesi</label>
      <div data-layer="Input control" class="program-choice-trigger"><span class="copy"></span></div>
    </div>
    <p data-slot="field-description" class="exam-venue"></p>
    <p id="exam-field-error" class="field-error" role="alert" tabindex="-1" hidden>Pilih pola seleksi dan jadwal ujian terlebih dahulu.</p>
  `;
  const modes = examOptions(record.offer);
  const modeField = fields.querySelector('#exam-mode-field');
  const sessionField = fields.querySelector('#exam-session-field');
  const sessionControl = sessionField.lastElementChild.cloneNode(true);
  const error = fields.querySelector('#exam-field-error');
  fields.querySelectorAll('label').forEach(markRequired);
  function menu(field, name, label, value, placeholder, options, onSelect) {
    field.querySelector('[data-layer="Input control"]').append(icon('chevronDown'));
    const trigger = selectMenu(field, { name, label, value, placeholder, options }, onSelect);
    trigger.id = name;
    trigger.setAttribute('aria-required', 'true');
    trigger.setAttribute('aria-describedby', error.id);
    return trigger;
  }
  let mode = examSchedule(record)?.mode ?? record.exam?.mode ?? (modes.length === 1 ? modes[0].value : '');
  const clearError = () => {
    error.hidden = true;
    fields.querySelectorAll('[aria-invalid]').forEach(field => field.removeAttribute('aria-invalid'));
  };
  menu(modeField, 'exam-mode', 'Pola seleksi', mode, 'Pilih pola seleksi', modes, value => {
    mode = value;
    record.exam = { ...record.exam, mode, session: '' };
    clearError();
    renderSession();
    save();
  });
  function renderSession() {
    const options = sessionsFor(mode);
    sessionField.lastElementChild.replaceWith(sessionControl.cloneNode(true));
    const trigger = menu(sessionField, 'exam-session', 'Tanggal dan sesi', record.exam?.session,
      mode ? 'Pilih tanggal dan sesi' : 'Pilih pola seleksi dulu', options, session => {
        record.exam = { ...record.exam, mode, session };
        clearError();
        save();
      });
    trigger.disabled = !options.length;
    fields.querySelector('.exam-venue').textContent = mode
      ? 'Lokasi simulasi · ' + examVenue(mode)
      : 'Jadwal dan lokasi mengikuti pola seleksi yang kamu pilih.';
  }
  renderSession();
  return fields;
}

export function validateExamFields(root) {
  const error = root.querySelector('#exam-field-error');
  if (!error) return;
  error.hidden = false;
  const missing = root.querySelector('#exam-mode[data-placeholder]') ?? root.querySelector('#exam-session');
  missing?.setAttribute('aria-invalid', 'true');
  error.focus();
}

export function wireExamPreferences(stage, record, save) {
  const payment = stage.querySelector('[data-layer="Choose payment"]');
  if (!payment) return;
  const card = document.createElement('section');
  card.dataset.slot = 'card';
  card.className = 'program-choice-card';
  card.setAttribute('aria-labelledby', 'exam-preferences-title');
  card.innerHTML = `
    <header class="card-heading-copy">
      <h2 id="exam-preferences-title" data-slot="card-title">3. Jadwal ujian</h2>
      <p data-slot="field-description">Tentukan sesi ujian simulasi sebelum membuat tagihan.</p>
    </header>
  `;
  card.append(examFields(record, save));
  payment.before(card);
}

export function showExam(stage, record, { save, refresh }) {
  const exam = record.exam ?? {};
  const session = examSchedule(record);
  const status = stage.querySelector('[data-layer="Registration status"]');
  if (!status) return;
  const summary = record.phase === 'paid' && usesCbtFlow(record) ? cbtStatus(record) : null;
  const main = document.createElement('section');
  main.className = 'exam-card';
  main.dataset.slot = 'card';
  main.setAttribute('aria-labelledby', 'exam-heading');
  main.innerHTML = `
    <header data-slot="card-header">
      <div class="card-heading-copy">
        <h2 id="exam-heading" data-slot="card-title" tabindex="-1"></h2>
      </div>
      <span data-slot="badge"></span>
    </header>
  `;
  main.querySelector('#exam-heading').textContent = summary ? 'Status pendaftaran' : 'Jadwal dan kartu ujian';
  const badge = main.querySelector('[data-slot="badge"]');
  badge.dataset.variant = exam.completedAt && !summary ? 'success' : session ? 'default' : 'secondary';
  badge.append(icon(exam.completedAt ? (summary ? 'clock' : 'check') : 'calendar'),
    summary?.label ?? (exam.completedAt ? 'Ujian selesai' : session ? 'Ujian terjadwal' : 'Belum memilih sesi'));
  if (!exam.completedAt) {
    const description = document.createElement('p');
    description.dataset.slot = 'card-description';
    if (!session) description.textContent = summary?.description ?? 'Lengkapi jadwal simulasi untuk membuka kartu ujian.';
    else description.textContent = session.mode === 'online'
      ? 'Siapkan kartu ujian dan identitas saat masuk ke ruang ujian daring.'
      : 'Bawa kartu ujian dan kartu identitas saat sesi ujian.';
    main.querySelector('.card-heading-copy').append(description);
  }
  if (summary) {
    main.dataset.layer = status.dataset.layer;
    status.replaceWith(main);
  } else status.after(main);
  const actions = document.createElement('footer');
  actions.dataset.slot = 'card-footer';
  actions.className = 'exam-actions';
  if (!session) {
    if (exam.completedAt) return;
    const form = document.createElement('form');
    form.className = 'selection-form';
    form.append(examFields(record, save));
    const choose = button('Simpan sesi ujian');
    choose.type = 'submit';
    actions.append(choose);
    form.append(actions);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!examSchedule(record)) return validateExamFields(form);
      refresh('Jadwal ujian tersimpan.');
    });
    main.append(form);
    return;
  }

  const details = detailsFor(examDetails(session));
  details.dataset.slot = 'card-content';
  const print = button('Cetak kartu ujian', exam.completedAt ? 'outline' : 'default');
  const printIcon = icon('note');
  printIcon.dataset.icon = 'inline-start';
  print.prepend(printIcon);
  print.addEventListener('click', () => printSelectionContent(examTicket(record, session)));
  actions.append(print);
  main.append(details, actions);
}

function selectionChoice(field, spec, onSelect) {
  const control = document.createElement('div');
  control.dataset.layer = 'Input control';
  control.className = 'program-choice-trigger';
  control.innerHTML = '<span class="copy"></span>';
  const chevron = icon('chevronDown');
  chevron.dataset.layer = 'Icon / chevron-down';
  control.append(chevron);
  field.append(control);
  return selectMenu(field, spec, onSelect);
}

function reportGradeLayout(editable = false) {
  if (matchMedia('(max-width: 1023px)').matches) {
    const frame = document.createElement('div');
    frame.className = 'report-grade-groups';
    frame.setAttribute('role', 'group');
    frame.setAttribute('aria-label', 'Nilai rapor');
    if (!editable) {
      frame.classList.add('report-grade-readonly');
      const columns = document.createElement('div');
      columns.className = 'report-grade-columns';
      columns.setAttribute('aria-hidden', 'true');
      for (const name of ['Mata pelajaran', ...reportSemesters.map(semester => 'Semester ' + semester)]) {
        const label = document.createElement('span');
        label.textContent = name;
        columns.append(label);
      }
      frame.append(columns);
    }
    return {
      frame,
      row(subject, required) {
        const group = document.createElement('section');
        group.className = 'report-grade-group';
        const title = document.createElement('h3');
        fillReportGradeLabel(title, subject, required);
        const semesters = document.createElement('div');
        semesters.className = 'report-grade-semesters';
        group.append(title, semesters);
        frame.append(group);
        return semester => {
          const entry = document.createElement('div');
          const label = document.createElement('span');
          label.dataset.slot = 'field-label';
          if (!editable) label.className = 'sr-only';
          label.textContent = 'Semester ' + semester;
          const value = document.createElement('div');
          value.className = 'report-grade-value';
          entry.append(label, value);
          semesters.append(entry);
          return value;
        };
      }
    };
  }

  const frame = document.createElement('div');
  frame.className = 'report-grade-frame';
  frame.dataset.slot = 'table-container';
  const table = document.createElement('table');
  table.className = 'report-grade-table';
  if (editable) table.classList.add('report-grade-inputs');
  table.dataset.slot = 'table';
  table.setAttribute('aria-label', 'Nilai rapor');
  const header = table.createTHead().insertRow();
  for (const [index, label] of ['Mata pelajaran', ...reportSemesters].entries()) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = index ? (editable ? 'Semester ' : 'Sem. ') + label : label;
    if (index) cell.setAttribute('aria-label', 'Semester ' + label);
    header.append(cell);
  }
  const body = table.createTBody();
  frame.append(table);
  return {
    frame,
    row(subject, required) {
      const row = body.insertRow();
      const label = document.createElement('th');
      label.scope = 'row';
      fillReportGradeLabel(label, subject, required);
      row.append(label);
      return () => row.insertCell();
    }
  };
}

function fillReportGradeLabel(label, subject, required) {
  label.textContent = subject.name;
  if (required) markRequired(label);
  if (required && subject.note) {
    const note = document.createElement('span');
    note.className = 'report-subject-note';
    note.textContent = subject.note;
    label.append(note);
  }
}

function reportResultTable(subjectGrades, gradeRanges) {
  const { frame, row } = reportGradeLayout();
  if (gradeRanges) {
    const cell = row({ name: 'Rentang nilai rapor' });
    for (const semester of reportSemesters) cell(semester).textContent = reportRangeFor(gradeRanges[semester]).label;
  }
  for (const subject of reportSubjects) {
    const cell = row(subject);
    for (const semester of reportSemesters) {
      const value = reportGrade(subjectGrades?.[subject.id], semester);
      const output = cell(semester);
      output.textContent = value === '' ? '—' : reportGradeFormat.format(String(value).replace(',', '.'));
      if (value === '') output.setAttribute('aria-label', 'Belum diisi');
    }
  }
  return frame;
}

function legacyReportAverages(grades) {
  const labels = ['Nilai rata-rata · Semester sebelumnya', 'Nilai rata-rata · Semester terakhir'];
  const details = detailsFor(labels.flatMap((label, index) => {
    const value = grades[index];
    return value === undefined || value === '' ? [] : [[label, reportGradeFormat.format(value)]];
  }));
  details.classList.add('report-results');
  return details;
}

function exampleReportFile(kind) {
  return { label: reportFileExamples[kind], sample: true };
}

export function exampleSubmittedReport(submittedAt, revised) {
  return {
    subjectGrades: Object.fromEntries(reportSubjects.map(({ id, sample }) => [id, sample.map(String)])),
    gradeRanges: Object.fromEntries(reportSemesters.map(semester => [semester, reportRanges[0].value])),
    file: exampleReportFile('report'),
    sampleFiles: reportDocumentKinds,
    revisedKinds: revised ? ['report'] : [],
    submittedAt
  };
}

export function showReportCard(stage, record, { save, formatFile, demoReady, previewFor, storeFile, submitReport }) {
  const report = record.reportCard ??= {};
  const draft = report.draft ??= {};
  const savedGrades = draft.subjectGrades ?? report.subjectGrades;
  const savedRanges = draft.gradeRanges ?? report.gradeRanges;
  const gradeRanges = Object.fromEntries(reportSemesters.map(semester => [semester, reportRangeFor(savedRanges?.[semester]).value]));
  let addedExamples = false;
  const subjectGrades = Object.fromEntries(reportSubjects.map(({ id, sample }) => [id, reportSemesters.map((semester, index) => {
    const value = reportGrade(savedGrades?.[id], semester);
    if (value !== '') return value;
    addedExamples = true;
    return String(sample[index]);
  })]));
  const drafts = { ...(draft.file && { report: draft.file }), ...draft.files };
  const files = Object.fromEntries(reportDocumentKinds.map(kind => {
    const label = reportDocumentLabel(record, kind);
    const sample = report.sampleFiles?.includes(kind) || (kind === 'report' && report.file?.sample);
    const current = drafts[kind] ?? (label ? { label, sample } : undefined);
    if (current || (kind === 'photo' && !demoReady)) return [kind, current];
    addedExamples = true;
    return [kind, drafts[kind] = exampleReportFile(kind)];
  }));
  if (addedExamples) {
    draft.subjectGrades = subjectGrades;
    draft.files = drafts;
    save();
  }
  const revising = record.phase === 'revision';
  const main = selectionView(stage, revising ? 'Perbaiki data rapor' : 'Isi data rapor',
    'Isi nilai setiap mata pelajaran untuk semester 4 dan 5, lalu lengkapi berkas pendaftaran.');
  const form = document.createElement('form');
  form.className = 'selection-form';
  form.innerHTML = `
    <section class="enrollment-step" data-slot="card" aria-labelledby="report-grades-title">
      <div class="card-heading-copy">
        <h2 id="report-grades-title" data-slot="card-title">Nilai rapor</h2>
        <p data-slot="field-description" id="report-grade-hint">Pilih rentang sesuai rapor tiap semester. Nilai desimal bisa ditulis dengan koma atau titik.</p>
      </div>
      <div class="report-subjects" data-slot="field-group"></div>
    </section>
    <section class="enrollment-step report-upload-section" data-slot="card" aria-labelledby="report-uploads-title">
      <header>
        <div class="card-heading-copy">
          <h2 id="report-uploads-title" data-slot="card-title">Dokumen persyaratan</h2>
          <p data-slot="field-description">Unggah berkas yang jelas dan terbaca. Semua dokumen wajib dilengkapi.</p>
        </div>
        <span data-slot="badge" data-variant="default" role="status"></span>
      </header>
      <ul class="report-document-list" role="list"></ul>
      <div id="report-document-upload"></div>
    </section>`;
  const gradeFields = form.querySelector('.report-subjects');
  const oldGrades = draft.grades ?? report.grades;
  if (oldGrades && !report.subjectGrades) gradeFields.append(legacyReportAverages(oldGrades));
  const { frame, row } = reportGradeLayout(true);
  const fieldsBySemester = new Map(reportSemesters.map(semester => [semester, []]));
  function validateGrade(input, semester, showInvalid = false) {
    const range = reportRangeFor(gradeRanges[semester]);
    const value = Number(input.value.replace(',', '.'));
    input.setCustomValidity(input.value && !Number.isNaN(value) && (value < range.min || value > range.max)
      ? `Masukkan nilai antara ${range.min} dan ${range.max}.` : '');
    input.title = `Masukkan nilai antara ${range.min} dan ${range.max}.`;
    if (input.validity.valid || showInvalid) {
      input.closest('[data-slot="field"]').toggleAttribute('data-invalid', !input.validity.valid);
      if (input.validity.valid) input.removeAttribute('aria-invalid');
      else input.setAttribute('aria-invalid', 'true');
    }
  }

  const rangeCell = row({ name: 'Rentang nilai rapor' }, true);
  for (const semester of reportSemesters) {
    const field = document.createElement('div');
    field.dataset.slot = 'field';
    selectionChoice(field, {
      name: `report-range-${semester}`, label: `Rentang nilai Semester ${semester}`,
      value: gradeRanges[semester], options: reportRanges
    }, value => {
      gradeRanges[semester] = value;
      draft.gradeRanges = gradeRanges;
      fieldsBySemester.get(semester).forEach(input => validateGrade(input, semester, Boolean(input.value)));
      save();
    });
    rangeCell(semester).append(field);
  }
  for (const subject of reportSubjects) {
    const cell = row(subject, true);
    for (const [index, semester] of reportSemesters.entries()) {
      const field = document.createElement('div');
      field.className = 'program-choice-row';
      field.dataset.slot = 'field';
      const id = `report-grade-${subject.id}-${semester}`;
      field.innerHTML = `
        <div class="web-control" data-slot="input-group">
          <input class="edit" id="${id}" data-slot="input" inputmode="decimal" maxlength="6" required>
        </div>`;
      const input = field.querySelector('input');
      input.setAttribute('aria-label', `${subject.name} · Semester ${semester}`);
      input.setAttribute('aria-describedby', 'report-grade-hint');
      input.pattern = reportGradePattern;
      input.value = subjectGrades[subject.id][index];
      validateGrade(input, semester);
      fieldsBySemester.get(semester).push(input);
      input.addEventListener('invalid', () => {
        field.setAttribute('data-invalid', '');
        input.setAttribute('aria-invalid', 'true');
      });
      input.addEventListener('input', () => {
        validateGrade(input, semester);
        subjectGrades[subject.id][index] = input.value;
        draft.subjectGrades = subjectGrades;
        save();
      });
      cell(semester).append(field);
    }
  }
  gradeFields.append(frame);
  const open = createDocumentPreview(stage);
  const uploadFields = form.querySelector('.report-document-list');
  const uploadPanel = form.querySelector('#report-document-upload');
  const count = form.querySelector('.report-upload-section [role="status"]');
  const uploads = new Map();
  function updateCount() {
    const ready = reportDocumentKinds.filter(kind => files[kind]).length;
    count.textContent = `${ready} dari ${reportDocumentKinds.length} siap`;
  }
  function showUpload(kind, focus = false) {
    for (const [key, { rowControl }] of uploads) rowControl.setAttribute('aria-pressed', String(key === kind));
    const { uploader } = uploads.get(kind);
    if (uploader.zone.parentElement !== uploadPanel) uploadPanel.replaceChildren(uploader.zone);
    if (focus) uploader.choose.focus();
  }
  for (const kind of reportDocumentKinds) {
    const name = documentName(kind);
    const title = kind === 'report' ? 'Unggah rapor semester 4 dan 5' : 'Unggah ' + name.toLocaleLowerCase('id-ID');
    const accept = kind === 'report' ? '.pdf' : kind === 'photo' ? '.jpg,.jpeg,.png' : '.pdf,.jpg,.jpeg,.png';
    const formats = kind === 'report' ? 'PDF' : kind === 'photo' ? 'JPG atau PNG' : 'PDF, JPG, atau PNG';
    const sizeHint = kind === 'report' ? 'Kurang dari 2 MB' : 'Maks. 5 MB';
    const rules = formats + ' · ' + sizeHint;
    const uploader = createFileUpload({
      id: 'selection-document-' + kind, title, accept, formats: rules,
      onFile(file) {
        const extension = file.name.toLowerCase().split('.').at(-1);
        const mime = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' }[extension];
        if (!accept.split(',').includes('.' + extension) || (file.type && file.type !== mime)) {
          uploader.setError('Pilih berkas dengan format ' + formats + '.');
          return;
        }
        if (!file.size || (kind === 'report' ? file.size >= 2 * 1024 * 1024 : file.size > 5 * 1024 * 1024)) {
          uploader.setError('Pilih berkas berisi data dengan ukuran yang sesuai.');
          return;
        }
        storeFile(kind, file);
        select({ label: formatFile(file) });
        save();
      }
    });
    const row = document.createElement('li');
    row.className = 'document-upload-row';
    row.innerHTML = `
      <div class="report-document-identity">
        <span class="submitted-document-icon" aria-hidden="true"></span>
        <div><strong></strong><span class="submitted-document-file"></span></div>
      </div>
      <div class="document-view-group"><span data-slot="badge"></span></div>`;
    row.querySelector('.submitted-document-icon').append(icon('note'));
    row.querySelector('strong').textContent = name;
    const info = row.querySelector('.submitted-document-file');
    const status = row.querySelector('[data-slot="badge"]');
    const rowControl = documentSelectButton(name, uploadPanel.id, () => showUpload(kind, true));
    info.id = 'report-document-info-' + kind;
    status.id = 'report-document-status-' + kind;
    rowControl.setAttribute('aria-describedby', `${status.id} ${info.id}`);
    row.prepend(rowControl);
    const view = documentViewButton(name, () => ({ file: files[kind].label, media: fileMedia() }), open);
    const example = documentViewButton(name, () => ({
      file: reportFileExamples[kind], media: documentMedia(name, { sample: true })
    }), open, 'Lihat contoh');
    status.after(view, example);
    function fileMedia() {
      const sample = files[kind]?.sample;
      return documentMedia(name, { upload: !sample && previewFor(kind, Boolean(drafts[kind])), replaced: !sample, sample });
    }
    function update() {
      const file = files[kind];
      const media = fileMedia();
      const thumbnail = file && (media.imageUrl || media.pdfUrl) ? documentThumbnail({ name, file: file.label, media, open }) : null;
      uploader.setSelection(file?.label, thumbnail);
      info.textContent = file?.label ?? rules;
      status.dataset.variant = file ? 'default' : 'secondary';
      status.replaceChildren(icon(file ? 'note' : 'upload'), file ? 'Siap dikirim' : 'Belum diunggah');
      const missingPreview = file && !thumbnail;
      const exampleMedia = missingPreview && documentMedia(name, { sample: true });
      example.hidden = !exampleMedia || !(exampleMedia.imageUrl || exampleMedia.pdfUrl);
      view.hidden = !file || !example.hidden;
      updateCount();
    }
    function select(file) {
      files[kind] = drafts[kind] = file;
      draft.files = drafts;
      uploader.setError('');
      update();
    }
    uploads.set(kind, { uploader, rowControl });
    uploadFields.append(row);
    update();
  }
  showUpload(reportDocumentKinds.find(kind => !files[kind]) ?? 'report');
  const send = button(revising ? 'Tinjau dan kirim revisi' : 'Tinjau dan kirim rapor');
  send.type = 'submit';
  form.append(send);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const missing = reportDocumentKinds.find(kind => !files[kind]);
    if (missing) {
      const { uploader } = uploads.get(missing);
      uploader.setError('Pilih berkas sebelum mengirim.');
      showUpload(missing, true);
      return;
    }
    const documents = documentConfirmationFiles(reportDocumentKinds.map(kind => {
      const name = documentName(kind);
      const file = files[kind];
      const upload = !file.sample && previewFor(kind, Boolean(drafts[kind]));
      return { name, file: file.label, ...documentMedia(name, { upload, replaced: !file.sample, sample: file.sample }) };
    }));
    documents.classList.add('report-confirmation-files');
    const updating = usesReportSelection(record);
    const approved = await confirmAction({
      title: updating ? 'Kirim pembaruan data rapor?' : 'Kirim data rapor?',
      description: 'Periksa nilai dan berkas sebelum data dikirim untuk diverifikasi.',
      details: [['Nilai rapor per semester', reportResultTable(subjectGrades, gradeRanges)], ['Berkas persyaratan', documents]],
      acknowledgement: 'Saya sudah memeriksa nilai dan memastikan semua berkas dapat dibaca.',
      focusTitle: true,
      confirm: updating ? 'Kirim pembaruan' : 'Kirim rapor',
      cancel: 'Kembali mengedit'
    });
    if (approved && form.isConnected) submitReport({ subjectGrades, gradeRanges, files, drafts });
  });
  main.append(form);
}

export function showReportGrades(stage, record) {
  const documents = stage.querySelector('[data-layer="Registration status"] .submitted-documents');
  if (!documents || !record.reportCard) return;
  const { subjectGrades, grades, gradeRanges } = record.reportCard;
  if (subjectGrades) {
    const section = document.createElement('section');
    section.className = 'report-grade-summary';
    section.setAttribute('aria-labelledby', 'report-grade-summary-title');
    section.innerHTML = '<h3 id="report-grade-summary-title">Nilai rapor</h3>';
    section.append(reportResultTable(subjectGrades, gradeRanges));
    documents.before(section);
  } else if (grades) documents.before(legacyReportAverages(grades));
}
