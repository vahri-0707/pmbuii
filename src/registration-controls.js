import { icon, markRequired, selectMenu } from './controls.js';
import { programs } from './programs.js';
import { admittedProgram, applicationFee, canRequestWithdrawal, programChoiceAllowed, programChoiceLimits, registrationCodes, registrationListLabel,
  registrationNextStep, registrationStatus, registrationSummaryRoute, usesCbtFlow, withdrawalListLabel, withdrawalPrograms, withdrawalStatus } from './registrations.js';

function programChoiceNames(choices) {
  return choices.map(slug => Object.hasOwn(programs, slug) ? programs[slug].name : '');
}

export function orderedProgramList(names) {
  const list = document.createElement('ol');
  list.className = 'ordered-programs';
  list.setAttribute('aria-label', 'Urutan pilihan program studi');
  names.forEach((name, index) => {
    if (!name) return;
    const item = document.createElement('li');
    item.value = index + 1;
    item.textContent = name;
    list.append(item);
  });
  return list;
}

export function showSidebarPrograms(container, choices) {
  const list = orderedProgramList(programChoiceNames(choices));
  const fallback = document.createElement('strong');
  fallback.textContent = 'Belum dipilih';
  container.replaceChildren(list.children.length ? list : fallback);
}

function addTableFilters(toolbar, records, update) {
  const filters = [
    { name: 'status', label: 'Status', all: 'Semua status' },
    { name: 'programs', label: 'Program studi', all: 'Semua prodi' },
    { name: 'track', label: 'Jalur masuk', all: 'Semua jalur' },
    { name: 'wave', label: 'Gelombang', all: 'Semua gelombang' }
  ];
  const values = {};
  const selects = document.createElement('div');
  selects.className = 'registration-table-filters';
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.dataset.slot = 'button';
  reset.dataset.variant = 'ghost';
  reset.textContent = 'Reset filter';
  reset.hidden = true;

  function renderSelects() {
    selects.replaceChildren();
    for (const { name, label, all } of filters) {
      const options = [...new Set(records.flatMap(record => record[name]))].filter(Boolean);
      if (['track', 'wave'].includes(name) && options.length < 2) continue;
      const field = document.createElement('div');
      const control = document.createElement('div');
      control.className = 'program-choice-trigger';
      control.dataset.layer = 'Input control';
      const caption = document.createElement('span');
      caption.className = 'copy';
      const chevron = icon('chevronDown');
      chevron.dataset.layer = 'Icon / chevron-down';
      control.append(caption, chevron);
      field.append(control);
      selectMenu(field, {
        name: 'registration-' + name, label, value: values[name] || all,
        options: [all, ...options].map(value => ({ value }))
      }, value => {
        values[name] = value === all ? '' : value;
        reset.hidden = !Object.values(values).some(Boolean);
        update(values);
      });
      selects.append(field);
    }
    selects.append(reset);
  }

  reset.addEventListener('click', () => {
    for (const { name } of filters) delete values[name];
    reset.hidden = true;
    renderSelects();
    selects.querySelector('button').focus();
    update(values);
  });
  renderSelects();
  toolbar.append(selects);
}

function showEmptyOverview(container, page, drafts, entries, portalLink) {
  const invoices = page === 'invoices';
  const withdrawals = page === 'withdrawals';
  const draft = !withdrawals && drafts.length === 1 ? drafts[0] : null;
  const steps = withdrawals ? [
    ['Cek hasil seleksi', 'Buka hasil seleksi dari Pendaftaran saya.'],
    ['Ajukan pengunduran diri', 'Pilih pendaftaran yang memenuhi syarat dan isi alasanmu.'],
    ['Pantau status', 'Cek perkembangan pengajuan di halaman Undur diri.']
  ] : invoices ? [
    ['Buat tagihan', 'Pilih prodi dan lengkapi formulir pendaftaran.'],
    ['Bayar tagihan', 'Ikuti petunjuk sesuai metode pembayaran.'],
    ['Lanjutkan seleksi', 'Ikuti langkah sesuai jalur setelah pembayaran terkonfirmasi.']
  ] : [
    ['Pilih program studi', 'Cek jalur, jadwal, dan syarat masuk.'],
    ['Isi formulir', 'Lengkapi data diri dan buat tagihan.'],
    ['Bayar formulir', 'Selesaikan pembayaran sesuai tagihan.'],
    ['Ikuti seleksi', 'Ikuti ujian atau lengkapi rapor sesuai jalur yang dipilih.']
  ];
  container.className = 'registration-overview';
  container.innerHTML = `
    <section class="registration-start" data-slot="card" aria-labelledby="registration-start-title">
      <div class="registration-start-status">
        <span class="registration-start-icon" aria-hidden="true"></span>
        <span data-slot="badge" data-variant="secondary"></span>
      </div>
      <div>
        <h2 id="registration-start-title">${withdrawals ? 'Belum ada pengajuan undur diri' : invoices ? 'Belum ada tagihan' : 'Mulai pendaftaran'}</h2>
        <p></p>
      </div>
      <div class="registration-start-actions"></div>
    </section>
    <section class="registration-steps" data-slot="card" aria-labelledby="registration-steps-title">
      <h2 id="registration-steps-title">${withdrawals ? 'Alur pengunduran diri' : invoices ? 'Alur pembayaran' : 'Alur pendaftaran'}</h2>
      <ol role="list">
        ${steps.map(([title, detail], index) => `
          <li${index === 0 ? ' aria-current="step"' : ''}>
            <span aria-hidden="true">${index + 1}</span><div><strong>${title}</strong><p>${detail}</p></div>
          </li>`).join('')}
      </ol>
    </section>
  `;
  container.querySelector('.registration-start-icon').append(icon(withdrawals ? 'note' : invoices ? 'wallet' : 'graduationCap'));
  container.querySelector('[data-slot="badge"]').textContent = withdrawals ? 'Belum bisa diajukan' : invoices
    ? drafts.length ? drafts.length + ' formulir draf' : 'Belum ada formulir'
    : 'Program belum dipilih';
  container.querySelector('.registration-start p').textContent = withdrawals
    ? 'Pendaftaran yang memenuhi syarat untuk undur diri akan muncul di sini.'
    : invoices
    ? drafts.length
      ? 'Lanjutkan formulir yang sudah kamu mulai. Tagihan akan muncul di halaman ini setelah dibuat.'
      : 'Pilih program studi dan lengkapi formulir. Tagihan akan muncul di halaman ini setelah dibuat.'
    : 'Bandingkan program studi, jalur masuk, dan gelombang yang tersedia. Setelah memilih prodi, kamu bisa mengisi formulir dan membuat tagihan.';

  const destination = draft ? 'form' : withdrawals || drafts.length ? 'registrations' : 'portal-catalog';
  const start = portalLink(destination, 'empty-overview-next', entries, draft ?? undefined);
  start.classList.add('web-primary');
  start.append(draft ? 'Lanjutkan formulir' : destination === 'registrations' ? 'Lihat pendaftaran'
    : 'Pilih program studi', icon('arrowRight'));
  const actions = container.querySelector('.registration-start-actions');
  actions.append(start);
  if (!withdrawals) {
    const guide = portalLink('help', 'empty-overview-guide', entries);
    guide.textContent = 'Lihat panduan';
    actions.append(guide);
  }
}

export function showRegistrationList(stage, page, records, entries, portalLink) {
  const invoices = page === 'invoices';
  const withdrawals = page === 'withdrawals';
  const applications = !invoices && !withdrawals;
  const content = stage.querySelector('[data-layer="Main content"], [data-layer="Main"]');
  const view = document.createElement('div');
  view.className = 'registration-list';
  view.innerHTML = `
    <header data-layer="Section heading">
      <div class="portal-section-heading">
        <p data-slot="overline">Ruang pendaftar</p>
        <h1 id="registration-page-title"></h1>
        <p></p>
      </div>
    </header>
    <div class="registration-table-section"></div>
  `;
  const rows = invoices ? records.filter(record => record.phase !== 'draft')
    : withdrawals ? records.filter(record => record.withdrawal || canRequestWithdrawal(record)) : records;
  view.querySelector('h1').textContent = withdrawals ? withdrawalListLabel : invoices ? 'Pembayaran' : registrationListLabel;
  view.querySelector('header p:last-child').textContent = withdrawals
    ? 'Ajukan pengunduran diri dan pantau statusnya untuk setiap pendaftaran.'
    : invoices
    ? 'Lihat status pembayaran untuk setiap formulir.'
    : rows.length ? 'Lanjutkan formulir dan pantau status setiap pendaftaran.'
      : 'Lihat langkah berikutnya untuk memulai pendaftaran.';

  const card = view.querySelector('.registration-table-section');
  if (!rows.length) {
    showEmptyOverview(card, page, records, entries, portalLink);
    content.replaceChildren(view);
    return;
  }

  if (!withdrawals) {
    const start = portalLink(invoices ? 'registrations' : 'portal-catalog', 'registration-list-next', entries);
    start.classList.add('web-primary');
    start.append(invoices ? 'Lihat pendaftaran' : 'Pendaftaran baru', icon('arrowRight'));
    view.querySelector('header').append(start);
  }

  const table = document.createElement('table');
  table.className = 'registration-table';
  table.dataset.slot = 'table';
  table.setAttribute('role', 'table');
  table.setAttribute('aria-labelledby', 'registration-page-title');
  const columns = [invoices ? 'Tagihan' : 'Pendaftaran', withdrawals ? 'Program studi' : 'Pilihan prodi',
    ...(invoices ? ['Total'] : []), withdrawals ? 'Status pengajuan' : 'Status',
    ...(applications ? ['Proses selanjutnya'] : []), 'Aksi'];
  const cellNames = ['reference', 'programs', ...(invoices ? ['total'] : []), 'status',
    ...(applications ? ['next-step'] : []), 'action'];
  const head = table.createTHead();
  head.dataset.slot = 'table-header';
  const header = head.insertRow();
  header.dataset.slot = 'table-row';
  header.setAttribute('role', 'row');
  for (const column of columns) {
    const title = document.createElement('th');
    title.scope = 'col';
    title.dataset.slot = 'table-head';
    title.setAttribute('role', 'columnheader');
    title.textContent = column;
    header.append(title);
  }
  if (invoices) table.classList.add('registration-table-invoices');
  if (applications) table.classList.add('registration-table-applications');
  const body = table.createTBody();
  body.dataset.slot = 'table-body';
  const dataRows = [];
  for (const record of rows) {
    const row = body.insertRow();
    row.dataset.slot = 'table-row';
    row.setAttribute('role', 'row');
    const tier = row.insertCell();
    const codes = registrationCodes(record);
    const number = invoices ? document.createElement('strong')
      : portalLink(registrationSummaryRoute(record.phase), 'registration-summary-' + record.id, entries, record);
    number.classList.add('registration-table-number');
    number.textContent = invoices ? codes.invoice : record.phase === 'draft' ? 'Formulir · Draf' : codes.registration;
    if (!invoices) {
      number.classList.add('registration-table-action');
      number.setAttribute('aria-label', 'Ringkasan · ' + codes.registration);
    }
    const context = document.createElement('span');
    context.className = 'registration-table-meta';
    context.textContent = record.offer.track + ' · ' + record.offer.wave;
    tier.append(number, context);
    const choices = row.insertCell();
    const { admitted, names } = withdrawals ? withdrawalPrograms(record) : { names: programChoiceNames(record.choices) };
    const programNames = names.filter(Boolean);
    if (admitted) {
      const label = document.createElement('small');
      label.className = 'registration-table-meta';
      label.textContent = 'Prodi diterima';
      choices.append(names[0], label);
    } else if (programNames.length) {
      choices.append(orderedProgramList(names));
    } else {
      choices.textContent = 'Belum dipilih';
    }
    if (invoices) row.insertCell().textContent = applicationFee(record.offer);
    const [status, tone, route, action] = withdrawals ? withdrawalStatus(record) : registrationStatus(record);
    const badge = document.createElement('span');
    badge.dataset.slot = 'badge';
    badge.dataset.variant = invoices ? record.phase === 'bill' ? 'warning' : 'success' : tone;
    badge.textContent = invoices ? record.phase === 'bill' ? 'Belum bayar' : 'Lunas' : status;
    if (applications && action === 'Pilih rekomendasi') badge.classList.add('recommendation-badge');
    const state = row.insertCell();
    state.append(badge);
    if (applications && !record.withdrawal && record.phase === 'accepted' && usesCbtFlow(record)) {
      const program = document.createElement('small');
      program.className = 'registration-table-meta';
      program.textContent = admittedProgram(record)?.name ?? '';
      state.append(program);
    }
    if (applications) row.insertCell().textContent = registrationNextStep(record);

    const actionRoute = invoices ? 'pay' : route;
    const link = portalLink(actionRoute, 'registration-' + record.id, entries, record);
    link.classList.add('registration-row-action');
    link.dataset.variant = 'outline';
    const actionLabel = invoices ? 'Lihat tagihan' : route === 'upload' ? 'Unggah berkas' : action;
    const actionIcon = icon(withdrawals && !record.withdrawal ? 'note'
      : { form: 'note', pay: 'wallet', upload: 'upload', replace: 'upload', 'report-card': 'note', exam: 'note',
          'result-letter': 'note', enrollment: actionLabel === 'Biaya pendidikan' ? 'wallet' : 'arrowRight' }[actionRoute] || 'eye');
    actionIcon.dataset.icon = 'inline-start';
    link.append(actionIcon, actionLabel);
    link.setAttribute('aria-label', actionLabel + ' · ' + (invoices ? codes.invoice : codes.registration));
    const actions = row.insertCell();
    actions.append(link);
    if (applications && !record.withdrawal && usesCbtFlow(record) &&
        (record.phase === 'accepted' || (record.phase === 'declined' && route !== 'result-letter'))) {
      const letter = portalLink('result-letter', 'registration-letter-' + record.id, entries, record);
      letter.classList.add('registration-row-action');
      letter.dataset.variant = 'outline';
      letter.setAttribute('aria-label', 'Surat hasil · ' + codes.registration);
      const file = icon('note');
      file.dataset.icon = 'inline-start';
      letter.append(file, 'Surat hasil');
      const group = document.createElement('div');
      group.className = 'registration-row-actions';
      group.append(letter, link);
      actions.append(group);
    }
    Array.from(row.cells).forEach((cell, index) => {
      cell.dataset.label = cell === choices && admitted ? 'Prodi diterima' : columns[index];
      cell.dataset.column = cellNames[index];
      cell.dataset.slot = 'table-cell';
      cell.setAttribute('role', 'cell');
    });
    dataRows.push({
      row,
      status: badge.textContent,
      programs: programNames,
      track: record.offer.track,
      wave: record.offer.wave,
      searchText: [codes.registration, codes.invoice, context.textContent, ...programNames, badge.textContent]
        .join(' ').toLocaleLowerCase('id')
    });
  }
  const tableFrame = document.createElement('div');
  tableFrame.dataset.slot = 'table-container';
  tableFrame.className = 'registration-table-frame';
  tableFrame.append(table);

  const search = document.createElement('input');
  search.type = 'search';
  search.placeholder = 'Cari nomor, prodi, atau status';
  search.setAttribute('aria-label', withdrawals ? 'Cari pengajuan undur diri' : invoices ? 'Cari tagihan' : 'Cari pendaftaran');
  search.className = 'edit';
  search.dataset.slot = 'input';
  const searchField = document.createElement('div');
  searchField.className = 'registration-search web-control';
  searchField.dataset.slot = 'input-group';
  searchField.append(icon('search'), search);
  const count = document.createElement('span');
  count.className = 'registration-table-meta';
  count.setAttribute('role', 'status');
  const toolbar = document.createElement('div');
  toolbar.className = 'registration-table-toolbar';
  toolbar.append(searchField);
  const noMatches = body.insertRow();
  noMatches.setAttribute('role', 'row');
  noMatches.className = 'registration-no-results';
  const message = noMatches.insertCell();
  message.colSpan = columns.length;
  message.setAttribute('role', 'cell');
  message.textContent = withdrawals ? 'Tidak ada pendaftaran yang cocok untuk undur diri.'
    : invoices ? 'Tidak ada tagihan yang cocok.' : 'Tidak ada pendaftaran yang cocok.';
  let filters = {};
  const updateResults = () => {
    const query = search.value.trim().toLocaleLowerCase('id');
    let visible = 0;
    for (const record of dataRows) {
      const matches = record.searchText.includes(query) &&
        (!filters.status || record.status === filters.status) &&
        (!filters.programs || record.programs.includes(filters.programs)) &&
        (!filters.track || record.track === filters.track) &&
        (!filters.wave || record.wave === filters.wave);
      record.row.hidden = !matches;
      if (matches) visible++;
    }
    count.textContent = visible + ' ' + (invoices ? 'tagihan' : 'pendaftaran');
    noMatches.hidden = visible > 0;
  };
  addTableFilters(toolbar, dataRows, values => {
    filters = values;
    updateResults();
  });
  toolbar.append(count);
  search.addEventListener('input', updateResults);
  card.append(toolbar, tableFrame);
  content.replaceChildren(view);
  updateResults();
}

export function wireProgramChoices(stage, record, readOnly, save) {
  const payment = stage.querySelector('[data-layer="Choose payment"]');
  const summary = stage.querySelector('[data-layer="Order summary"]');
  if (!summary) return;
  const summaryChoices = document.createElement('div');
  summaryChoices.className = 'program-choice-summary';
  summary.querySelector(':scope > [data-slot="badge"]')?.replaceWith(summaryChoices);
  const updateSummary = () => summaryChoices.replaceChildren(orderedProgramList(programChoiceNames(record.choices.filter(Boolean))));
  updateSummary();
  if (readOnly || !payment) return;

  const card = document.createElement('section');
  card.dataset.slot = 'card';
  card.className = 'program-choice-card';
  card.setAttribute('aria-labelledby', 'program-choice-title');
  card.innerHTML = `
    <div>
      <h2 id="program-choice-title">2. Pilihan program studi</h2>
      <p id="program-choice-hint" data-slot="field-description"></p>
    </div>
    <div class="program-choice-fields" data-slot="field-group"></div>
    <p id="program-choice-error" class="field-error" tabindex="-1" role="alert" hidden>Lengkapi pilihan wajib. Gunakan prodi yang berbeda dan tersedia di jalur ini.</p>
  `;
  const rows = card.querySelector('.program-choice-fields');
  const error = card.querySelector('#program-choice-error');
  const { min, max } = programChoiceLimits(record.offer);
  card.querySelector('#program-choice-hint').textContent = max === 1
    ? 'Jalur ini menyediakan satu pilihan, yaitu Kedokteran.'
    : 'Pilihan pertama wajib. Kamu bisa menambahkan hingga dua prodi lain sesuai urutan prioritas.';
  function changed(focusIndex) {
    error.hidden = true;
    save();
    updateChoices(focusIndex);
    updateSummary();
  }
  function updateChoices(focusIndex) {
    const available = Object.entries(programs).filter(([slug]) => programChoiceAllowed(slug, record.offer));
    rows.replaceChildren(...record.choices.map((selected, index) => {
      const required = index < min;
      const options = available.map(([slug, program]) => {
        const used = record.choices.indexOf(slug);
        const other = used >= 0 && used !== index;
        return {
          value: slug,
          label: program.name,
          disabled: other && !selected,
          detail: other ? (selected ? 'Tukar dengan pilihan ' : 'Sudah di pilihan ') + (used + 1) : undefined
        };
      });
      if (!required && selected) options.unshift({ value: '', label: 'Kosongkan pilihan' });
      const label = 'Pilihan ' + (index + 1) + (required ? '' : ' (opsional)');
      return programField('program-choice-' + index, label, {
        required, value: selected, placeholder: 'Pilih program studi', options
      }, value => {
        const previousIndex = value ? record.choices.indexOf(value) : -1;
        if (previousIndex >= 0 && previousIndex !== index) record.choices[previousIndex] = selected;
        record.choices[index] = value;
        changed(index);
      });
    }));
    if (focusIndex !== undefined) rows.querySelectorAll('[role="combobox"]')[focusIndex]?.focus({ preventScroll: true });
  }
  updateChoices();
  payment.before(card);
}

function programField(name, title, spec, onSelect) {
  const field = document.createElement('div');
  field.className = 'program-choice-row';
  field.dataset.slot = 'field';
  const label = document.createElement('label');
  label.dataset.slot = 'field-label';
  label.htmlFor = name;
  label.textContent = title;
  if (spec.required) markRequired(label);
  const control = document.createElement('div');
  control.dataset.layer = 'Input control';
  control.className = 'program-choice-trigger';
  const caption = document.createElement('span');
  caption.className = 'copy';
  control.append(caption, icon('chevronDown'));
  field.append(label, control);
  const trigger = selectMenu(field, { name, label: title, ...spec }, onSelect);
  trigger.id = name;
  if (spec.required) trigger.setAttribute('aria-required', 'true');
  trigger.setAttribute('aria-describedby', 'program-choice-hint program-choice-error');
  return field;
}
