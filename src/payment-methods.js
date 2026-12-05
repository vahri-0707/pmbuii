import { icon, markRequired } from './controls.js';
import { filledPmbIcon } from './pmb-icons.js';
import { sitePath } from './site-path.js';

export const defaultPaymentMethod = 'virtual-account';

const methods = {
  [defaultPaymentMethod]: {
    title: 'Transfer virtual account',
    description: 'Bayar lewat aplikasi bank atau ATM.',
    hint: 'Nomor virtual account ditampilkan setelah tagihan dibuat.',
    receipt: 'Virtual account · Bank Syariah Indonesia',
    icon: 'bank'
  },
  qris: {
    title: 'QRIS',
    description: 'Pindai kode QR dari tagihan.',
    hint: 'Kode QRIS demo ditampilkan setelah tagihan dibuat.',
    receipt: 'QRIS',
    icon: 'qrCode',
    steps: [
      'Buka pemindai QR di aplikasi pembayaran.',
      'Arahkan kamera ke kode QR demo pada tagihan.',
      'Periksa total pembayaran yang ditampilkan di portal.',
      'Pilih Cek status pembayaran untuk melanjutkan simulasi.'
    ]
  }
};

export function paymentMethod(id) {
  return Object.hasOwn(methods, id) ? methods[id] : methods[defaultPaymentMethod];
}

export function wirePaymentChoices(stage, selectedId, onChange) {
  const original = stage.querySelector('[data-layer="Selected payment method"]');
  if (!original) return;
  const title = original.parentElement.querySelector('h2');
  if (title) markRequired(title);
  const hint = original.nextElementSibling.querySelector('.copy');
  const group = document.createElement('fieldset');
  group.className = 'payment-methods';
  const legend = document.createElement('legend');
  legend.className = 'sr-only';
  legend.textContent = 'Metode pembayaran';
  const choices = document.createElement('div');
  choices.className = 'payment-method-options';
  group.append(legend, choices);

  const selected = paymentMethod(selectedId);
  hint.textContent = selected.hint;
  for (const [id, method] of Object.entries(methods)) {
    const label = document.createElement('label');
    label.className = 'payment-method';
    label.innerHTML = `
      <input class="sr-only" type="radio" name="payment-method">
      <span class="payment-method-icon" aria-hidden="true"></span>
      <span class="payment-method-copy">
        <strong></strong>
        <span></span>
      </span>
      <span class="payment-method-mark" aria-hidden="true"></span>
    `;
    const radio = label.querySelector('input');
    radio.value = id;
    radio.required = true;
    radio.checked = method === selected;
    const title = label.querySelector('strong');
    title.id = 'method-' + id;
    title.textContent = method.title;
    const description = label.querySelector('.payment-method-copy > span');
    description.id = title.id + '-description';
    description.textContent = method.description;
    radio.setAttribute('aria-labelledby', title.id);
    radio.setAttribute('aria-describedby', description.id);
    label.querySelector('.payment-method-icon').append(filledPmbIcon(method.icon));
    label.querySelector('.payment-method-mark').append(icon('check'));
    choices.append(label);
  }
  group.addEventListener('change', event => {
    const id = event.target.value;
    hint.textContent = paymentMethod(id).hint;
    onChange(id);
  });
  original.replaceWith(group);
}

export function wirePaymentInstructions(stage, method) {
  if (!method.steps) return;
  const invoice = stage.querySelector('[data-layer="Virtual account instructions"]');
  const account = invoice.querySelector('[data-layer="Bank account"]');
  const instructions = invoice.querySelectorAll('[data-layer^="Instruction "] > .text > .copy');
  instructions.forEach((text, index) => { text.textContent = method.steps[index]; });
  invoice.querySelector('[data-layer="Aksi pembayaran"] > .text > .copy').textContent =
    'Pengecekan status di prototipe ini menggunakan simulasi pembayaran.';

  const panel = document.createElement('div');
  panel.className = 'payment-demo-details';
  const copy = document.createElement('div');
  copy.className = 'payment-demo-copy';
  const title = document.createElement('strong');
  title.textContent = 'Kode QRIS · demo';
  const note = document.createElement('p');
  note.textContent = 'Gunakan tombol Cek status pembayaran untuk mencoba alurnya.';
  const qr = document.createElement('img');
  qr.src = sitePath('/assets/pmb-qris-demo.png');
  qr.alt = 'Kode QR simulasi tagihan PMB';
  qr.width = 108;
  qr.height = 108;
  copy.append(title, note);
  panel.append(qr, copy);
  account.replaceWith(panel);
}
