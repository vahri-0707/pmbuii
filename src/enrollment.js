import { confirmAction } from './confirmation.js';
import { icon, markRequired } from './controls.js';
import { admittedProgram, enrollmentDeadline, registrationCodes, rupiah, usesCbtFlow } from './registrations.js';
import { printSelectionDocument } from './selection-controls.js';
import { sitePath } from './site-path.js';
import { createFileUpload } from './file-upload.js';
import { markRegistrationActivity } from './registration-summary.js';
import { enrollmentGatewayHref } from './enrollment-navigation.js';

const officialGuide = 'https://pmb.uii.ac.id/registrasi/';
const demoInstallment = rupiah(6000000);
const timestamp = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta'
});
const documentFields = [
  ['graduation', 'Ijazah atau surat keterangan lulus'],
  ['identity', 'KTP atau kartu keluarga'],
  ['birth', 'Akta kelahiran'],
  ['statement', 'Surat pernyataan taat aturan'],
  ['photo', 'Pas foto untuk KTM']
];
const colorTestPrograms = ['arsitektur', 'teknik-kimia', 'teknik-industri', 'teknik-elektro', 'rekayasa-tekstil',
  'kimia', 'farmasi', 'pendidikan-kimia', 'kedokteran'];

function enrollmentDocuments(record) {
  const program = record.admittedProgram ?? record.choices[0];
  const documents = [...documentFields];
  if (colorTestPrograms.includes(program)) documents.push(['color-test', 'Surat keterangan tidak buta warna']);
  if (program === 'kedokteran') documents.push(['health', 'Surat keterangan sehat jasmani']);
  return documents;
}

function exampleEnrollmentData(record) {
  return {
    address: 'Jalan Contoh, Sleman, Yogyakarta',
    files: Object.fromEntries(enrollmentDocuments(record).map(([name]) => [
      name, 'Contoh-' + name + (name === 'photo' ? '.jpg' : '.pdf')
    ]))
  };
}

function button(text, variant = 'default') {
  const control = document.createElement('button');
  control.type = 'button';
  control.dataset.slot = 'button';
  control.dataset.variant = variant;
  control.textContent = text;
  return control;
}

function step(title, status, tone, description) {
  const item = document.createElement('li');
  item.className = 'enrollment-step';
  item.dataset.slot = 'card';
  item.innerHTML = `
    <header data-slot="card-header">
      <div class="card-heading-copy">
        <h2 data-slot="card-title"></h2>
        <p data-slot="card-description"></p>
      </div>
      <span data-slot="badge"></span>
    </header>`;
  item.querySelector('h2').textContent = title;
  item.querySelector('p').textContent = description;
  const badge = item.querySelector('[data-slot="badge"]');
  badge.textContent = status;
  badge.dataset.variant = tone;
  return item;
}

export function showEnrollment(stage, record, { entries, portalLink, enrollmentHref }) {
  const content = stage.querySelector('[data-layer="Main content"], [data-layer="Main"]');
  const view = document.createElement('div');
  view.className = 'registration-list enrollment-view';
  view.innerHTML = `
    <header data-layer="Section heading">
      <div class="portal-section-heading">
        <p data-slot="overline">Ruang pendaftar</p>
        <h1>Daftar ulang</h1>
        <p data-slot="page-description">Bayar tagihan, masuk lewat UII Gateway, lalu isi data registrasi di UII Personal.</p>
      </div>
    </header>
    <div class="enrollment-columns">
      <ol class="enrollment-steps" aria-label="Tahapan daftar ulang"></ol>
      <aside class="enrollment-summary" data-slot="card" aria-labelledby="enrollment-summary-title">
        <header class="card-heading-copy" data-slot="card-header">
          <h2 id="enrollment-summary-title" data-slot="card-title">Ringkasan penerimaan</h2>
          <p data-slot="card-description">Daftar ulang dalam mode simulasi.</p>
        </header>
        <dl class="enrollment-details" data-slot="card-content">
          <div><dt>Nomor pendaftaran</dt><dd></dd></div>
          <div><dt>Program studi diterima</dt><dd></dd></div>
        </dl>
        <footer data-slot="card-footer"></footer>
      </aside>
    </div>`;
  const { paid, gatewayReady, submittedAt } = record.enrollment ?? {};
  const codes = registrationCodes(record);
  const details = view.querySelectorAll('.enrollment-details dd');
  details[0].textContent = codes.registration;
  details[1].textContent = admittedProgram(record)?.name ?? 'Program diterima';
  const result = portalLink('accepted', 'enrollment-result', entries, record);
  result.dataset.slot = 'button';
  result.dataset.variant = 'outline';
  result.append('Lihat hasil seleksi');
  const guide = document.createElement('a');
  guide.href = officialGuide;
  guide.textContent = 'Panduan resmi daftar ulang';
  view.querySelector('aside footer').append(result, guide);

  const payment = step('1. Tagihan biaya pendidikan', paid ? 'Lunas' : 'Belum bayar', paid ? 'success' : 'warning',
    'Angsuran pertama daftar ulang. Tagihan ini terpisah dari biaya formulir pendaftaran.');
  const invoice = document.createElement('dl');
  invoice.className = 'enrollment-details enrollment-invoice';
  invoice.innerHTML = `
    <div><dt>Nomor tagihan</dt><dd></dd></div>
    <div><dt>Total simulasi</dt><dd></dd></div>
    <div><dt>Batas daftar ulang</dt><dd></dd></div>`;
  const invoiceValues = invoice.querySelectorAll('dd');
  invoiceValues[0].textContent = codes.enrollment;
  invoiceValues[1].textContent = demoInstallment;
  invoiceValues[2].textContent = enrollmentDeadline;
  payment.append(invoice);
  if (!paid) payment.setAttribute('aria-current', 'step');
  if (usesCbtFlow(record)) {
    const paymentActions = document.createElement('footer');
    paymentActions.className = 'enrollment-actions enrollment-payment-actions';
    const print = button('Cetak rincian biaya', 'outline');
    print.addEventListener('click', () => printSelectionDocument('Rincian biaya pendidikan simulasi', [
      ['Nomor pendaftaran', codes.registration], ['Nama peserta', record.applicant.name],
      ['Program studi diterima', admittedProgram(record)?.name ?? '—'], ['Nomor tagihan', codes.enrollment],
      ['Angsuran pertama simulasi', demoInstallment], ['Batas daftar ulang', enrollmentDeadline], ['Status', paid ? 'Lunas' : 'Belum bayar']
    ]));
    paymentActions.append(print);
    payment.append(paymentActions);
  }

  const gateway = step('2. Verifikasi akun di UII Gateway', gatewayReady ? 'Akun terverifikasi' : paid ? 'Siap dilanjutkan' : 'Menunggu pembayaran',
    gatewayReady ? 'success' : 'secondary',
    gatewayReady ? 'Akun sudah terverifikasi dan dapat digunakan untuk membuka UII Personal.'
      : paid ? 'Verifikasi akun di Gateway demo untuk lanjut ke UII Personal.'
        : 'Verifikasi akun di Gateway tersedia setelah pembayaran daftar ulang tercatat.');
  if (paid && !gatewayReady) {
    gateway.setAttribute('aria-current', 'step');
    const access = document.createElement('a');
    access.dataset.slot = 'button';
    access.href = enrollmentGatewayHref(enrollmentHref);
    access.append('Masuk ke Gateway demo', icon('arrowRight'));
    gateway.append(access);
  }

  const keyIn = step('3. Key-in data di UII Personal',
    submittedAt ? 'Menunggu verifikasi' : gatewayReady ? 'Siap diisi' : paid ? 'Menunggu Gateway' : 'Menunggu pembayaran',
    submittedAt || gatewayReady ? 'default' : 'secondary',
    submittedAt ? 'Data registrasi dikirim dari UII Personal. Pantau status verifikasi di halaman Daftar ulang.'
      : gatewayReady ? 'Masuk lewat UII Gateway untuk membuka formulir registrasi di UII Personal.'
        : 'Formulir di UII Personal dapat dibuka setelah akun Gateway terverifikasi.');
  if (submittedAt) keyIn.append(enrollmentReceipt(record));
  else if (gatewayReady) {
    keyIn.setAttribute('aria-current', 'step');
    const action = document.createElement('a');
    action.dataset.slot = 'button';
    action.href = enrollmentGatewayHref(enrollmentHref);
    action.append('Buka UII Personal', icon('arrowRight'));
    keyIn.append(action);
  }
  view.querySelector('.enrollment-steps').append(payment, gateway, keyIn);
  content.replaceChildren(view);
}

function enrollmentReceipt(record) {
  const { submittedAt, files } = record.enrollment;
  const receipt = document.createElement('dl');
  receipt.className = 'enrollment-details enrollment-invoice';
  receipt.innerHTML = '<div><dt>Waktu pengiriman</dt><dd></dd></div><div><dt>Berkas terkirim</dt><dd></dd></div>';
  const [date, documents] = receipt.querySelectorAll('dd');
  date.textContent = timestamp.format(new Date(submittedAt)) + ' WIB';
  documents.textContent = Object.values(files ?? {}).filter(Boolean).length + ' berkas';
  return receipt;
}

export function personalRegistrationView(record, { enrollmentHref, save, onSubmitted }) {
  const view = document.createElement('div');
  view.className = 'stage personal-registration';
  view.innerHTML = `
    <header class="personal-registration-header">
      <div class="personal-registration-brand">
        <img alt="Universitas Islam Indonesia" width="128" height="40">
        <span>UII Personal</span>
      </div>
    </header>
    <main class="personal-registration-content">
      <header class="portal-section-heading">
        <p data-slot="overline">Registrasi mahasiswa baru</p>
        <h1 tabindex="-1">Isi data registrasi</h1>
        <p data-slot="page-description"></p>
      </header>
      <section class="personal-registration-card" data-slot="card" aria-labelledby="personal-registration-card-title">
        <header class="card-heading-copy">
          <h2 id="personal-registration-card-title" data-slot="card-title"></h2>
          <p data-slot="field-description"></p>
        </header>
      </section>
    </main>`;
  view.querySelector('img').src = sitePath('/assets/7f17c4064f41210d37ab8fe75c1c86772e04dd0a.png');
  const back = document.createElement('a');
  back.dataset.slot = 'button';
  back.dataset.variant = 'outline';
  back.href = enrollmentHref;
  back.append(icon('arrowLeft'), 'Kembali ke Daftar ulang');
  view.querySelector('.personal-registration-header').append(back);

  const submitted = Boolean(record.enrollment.submittedAt);
  view.querySelector('[data-slot="page-description"]').textContent = submitted
    ? 'Pantau status verifikasi di halaman Daftar ulang.'
    : 'Isi alamat dan unggah dokumen registrasi. Prototipe menyimpan nama berkas di sesi browser.';
  const card = view.querySelector('.personal-registration-card');
  card.querySelector('h2').textContent = submitted ? 'Data registrasi terkirim' : 'Data diri dan dokumen';
  card.querySelector('p').textContent = registrationCodes(record).registration + ' · ' + (admittedProgram(record)?.name ?? 'Program diterima');
  if (submitted) {
    const badge = document.createElement('span');
    badge.dataset.slot = 'badge';
    badge.dataset.variant = 'default';
    badge.textContent = 'Menunggu verifikasi';
    card.append(badge, enrollmentReceipt(record));
  } else {
    mountKeyIn(card, record, save, patch => {
      record.enrollment = { ...record.enrollment, ...patch };
      save();
      onSubmitted();
    });
  }
  return view;
}

function mountKeyIn(step, record, save, update) {
  const form = document.createElement('form');
  form.className = 'enrollment-form';
  form.innerHTML = `
    <div data-slot="field-group" class="enrollment-fields">
      <div data-slot="field" class="program-choice-row">
        <label data-slot="field-label" for="enrollment-address">Alamat domisili</label>
        <textarea data-slot="textarea" id="enrollment-address" name="address" rows="2" maxlength="300" required></textarea>
      </div>
    </div>
    <div class="enrollment-actions"></div>`;
  step.append(form);
  const fields = form.querySelector('.enrollment-fields');
  const address = form.elements.namedItem('address');
  markRequired(fields.querySelector('label'));
  const draft = record.enrollment;
  draft.files ??= {};
  address.value = draft.address ?? '';
  address.addEventListener('input', () => {
    draft.address = address.value;
    save();
  });
  const documents = enrollmentDocuments(record);

  const uploaders = new Map();
  for (const [name, title] of documents) {
    const photo = name === 'photo';
    const formats = photo ? 'JPG atau PNG' : 'PDF';
    const uploader = createFileUpload({
      id: 'enrollment-' + name,
      title: 'Unggah ' + title.toLowerCase(),
      formats, required: true,
      accept: photo ? '.jpg,.jpeg,.png' : '.pdf',
      onFile(file) {
        const valid = (photo ? /\.(jpe?g|png)$/i : /\.pdf$/i).test(file.name);
        if (!valid || !file.size) {
          uploader.setError(valid ? 'Pilih berkas yang berisi data.' : 'Pilih berkas ' + formats + '.');
          return;
        }
        draft.files[name] = file.name;
        uploader.setError('');
        uploader.setSelection(file.name);
        save();
      }
    });
    uploaders.set(name, uploader);
    uploader.setSelection(draft.files[name]);
    fields.append(uploader.zone);
  }
  const example = button('Isi data contoh', 'outline');
  example.addEventListener('click', () => {
    const sample = exampleEnrollmentData(record);
    address.value = draft.address = sample.address;
    Object.assign(draft.files, sample.files);
    for (const [name, file] of Object.entries(sample.files)) {
      const uploader = uploaders.get(name);
      uploader.setError('');
      uploader.setSelection(file);
    }
    save();
  });
  const send = button('Tinjau dan kirim');
  send.type = 'submit';
  form.querySelector('.enrollment-actions').append(example, send);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!address.value.trim()) {
      address.value = '';
      address.reportValidity();
      return;
    }
    const missing = documents.find(([name]) => !draft.files[name]);
    if (missing) {
      const uploader = uploaders.get(missing[0]);
      uploader.setError('Pilih berkas ' + missing[1].toLowerCase() + '.');
      uploader.choose.focus();
      return;
    }
    const approved = await confirmAction({
      title: 'Kirim data daftar ulang?',
      description: 'Data registrasi akan masuk ke tahap verifikasi dalam simulasi.',
      details: [['Alamat domisili', address.value.trim()], ['Kelengkapan berkas', documents.length + ' berkas siap dikirim']],
      confirm: 'Kirim data'
    });
    if (approved && form.isConnected) update({ address: address.value.trim(), submittedAt: new Date().toISOString() });
  });
}
