import { icon, markRequired } from './controls.js';
import { confirmAction } from './confirmation.js';
import { orderedProgramList } from './registration-controls.js';
import { registrationCodes, withdrawalListLabel, withdrawalPrograms, withdrawalStatus } from './registrations.js';

const officialGuide = 'https://pmb.uii.ac.id/undurdiri/';
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' });

export function addWithdrawalMenuItem(menuGroup, before, active, entries) {
  if (!menuGroup) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'portal-withdrawal-menu-item';
  button.dataset.slot = 'sidebar-menu-button';
  button.dataset.action = 'sidebar-withdrawals';
  if (active) button.setAttribute('aria-current', active);
  const menuIcon = document.createElement('span');
  menuIcon.dataset.slot = 'sidebar-menu-icon';
  menuIcon.append(icon('squareX'));
  const label = document.createElement('span');
  label.textContent = withdrawalListLabel;
  button.append(menuIcon, label);
  menuGroup.insertBefore(button, before);
  entries.set(button.dataset.action, { action: ['ROUTE', 'withdrawals'] });
}

export function showWithdrawal(stage, record, entries, portalLink, submit) {
  const content = stage.querySelector('[data-layer="Main content"], [data-layer="Main"]');
  const view = document.createElement('div');
  const request = record.withdrawal;
  const { admitted, names } = withdrawalPrograms(record);
  const programLabel = admitted ? 'Prodi diterima' : 'Pilihan program studi';
  view.className = 'registration-list withdrawal-view';
  view.innerHTML = `
    <header data-layer="Section heading">
      <div class="portal-section-heading">
        <p data-slot="overline">Ruang pendaftar</p>
        <h1>${request ? 'Detail pengajuan undur diri' : 'Ajukan pengunduran diri'}</h1>
        <p>${request ? 'Lihat status dan alasan pengunduran diri yang kamu kirim.' : 'Periksa pendaftaran dan isi alasan pengunduran diri.'}</p>
      </div>
    </header>
    <div class="withdrawal-columns">
      <aside class="withdrawal-card withdrawal-summary" data-slot="card" aria-labelledby="withdrawal-registration-title">
        <header class="withdrawal-card-header">
          <h2 id="withdrawal-registration-title">Ringkasan pendaftaran</h2>
          <span data-slot="badge"></span>
        </header>
        <dl class="withdrawal-registration">
          <div><dt>Nomor pendaftaran</dt><dd id="withdrawal-registration-number"></dd></div>
          <div><dt>Jalur dan gelombang</dt><dd id="withdrawal-offer"></dd></div>
          <div><dt>${programLabel}</dt><dd id="withdrawal-program"></dd></div>
        </dl>
      </aside>
    </div>`;

  const [status, tone] = withdrawalStatus(record);
  const { registration: number } = registrationCodes(record);
  const badge = view.querySelector('[data-slot="badge"]');
  badge.textContent = status;
  badge.dataset.variant = tone;
  view.querySelector('#withdrawal-registration-number').textContent = number;
  const programDetail = admitted ? names[0] : orderedProgramList(names);
  view.querySelector('#withdrawal-program').append(programDetail);
  view.querySelector('#withdrawal-offer').textContent = record.offer.track + ' · ' + record.offer.wave;

  const back = portalLink('withdrawals', 'withdrawal-back', entries);
  back.classList.add('registration-row-action');
  back.dataset.variant = 'outline';
  back.append(icon('arrowLeft'), 'Kembali ke Undur diri');

  const card = document.createElement('section');
  card.className = 'withdrawal-card withdrawal-main';
  card.dataset.slot = 'card';
  card.setAttribute('aria-labelledby', 'withdrawal-request-title');
  if (request) {
    card.innerHTML = `
      <h2 id="withdrawal-request-title">Pengajuan</h2>
      <dl class="withdrawal-request-details">
        <div><dt>Tanggal pengajuan</dt><dd></dd></div>
        <div><dt>Alasan pengunduran diri</dt><dd></dd></div>
      </dl>
      <p>Status pengajuan tersimpan dalam simulasi portal.</p>`;
    const [date, reason] = card.querySelectorAll('dd');
    date.textContent = dateFormat.format(new Date(request.submittedAt)) + ' WIB';
    reason.textContent = request.reason;
    const actions = document.createElement('div');
    actions.className = 'withdrawal-actions withdrawal-page-actions';
    actions.append(back);
    card.append(actions);
  } else {
    card.innerHTML = `
      <h2 id="withdrawal-request-title"><label for="withdrawal-reason">Alasan pengunduran diri</label></h2>
      <form class="withdrawal-form" novalidate>
        <div data-slot="field-group">
          <div data-slot="field" class="program-choice-row">
            <textarea id="withdrawal-reason" data-slot="textarea" rows="4" maxlength="500" required aria-describedby="withdrawal-hint"></textarea>
            <p id="withdrawal-hint" data-slot="field-description">Maksimal 500 karakter.</p>
            <p id="withdrawal-error" role="alert" hidden>Isi alasan pengunduran diri.</p>
          </div>
        </div>
        ${admitted ? `<p>Jika kamu sudah membayar biaya daftar ulang, cek ketentuan pengembalian dana di <a href="${officialGuide}" target="_blank" rel="noopener noreferrer">panduan resmi UII</a>.</p>` : ''}
        <div class="withdrawal-actions withdrawal-page-actions">
          <button type="submit" data-slot="button" data-variant="default">Tinjau pengajuan</button>
        </div>
      </form>`;
    card.querySelector('.withdrawal-actions').prepend(back);
    markRequired(card.querySelector('label'));
    wireConfirmation(card, view, number, programLabel, admitted ? names[0] : orderedProgramList(names), submit);
  }
  view.querySelector('.withdrawal-columns').append(card);
  content.replaceChildren(view);
}

function wireConfirmation(card, view, number, programLabel, program, submit) {
  const form = card.querySelector('form');
  const field = form.querySelector('[data-slot="field"]');
  const reason = form.querySelector('textarea');
  const error = form.querySelector('#withdrawal-error');
  reason.addEventListener('input', () => {
    field.removeAttribute('data-invalid');
    reason.removeAttribute('aria-invalid');
    reason.setAttribute('aria-describedby', 'withdrawal-hint');
    error.hidden = true;
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const text = reason.value.trim();
    if (text) {
      const accepted = await confirmAction({
        title: 'Kirim pengajuan undur diri?',
        description: 'Pengajuan ini berlaku untuk pendaftaran ' + number + '.',
        details: [[programLabel, typeof program === 'string' ? program : program.cloneNode(true)], ['Alasan', text]],
        confirm: 'Kirim pengajuan', cancel: 'Kembali mengedit', destructive: true
      });
      if (accepted && view.isConnected) submit(text);
      return;
    }
    field.dataset.invalid = '';
    reason.setAttribute('aria-invalid', 'true');
    reason.setAttribute('aria-describedby', 'withdrawal-hint withdrawal-error');
    error.hidden = false;
    reason.focus();
  });
}
