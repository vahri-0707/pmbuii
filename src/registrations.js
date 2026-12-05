import { programs } from './programs.js';

const firstNumber = 842;
const recordFields = ['phase', 'paymentMethod', 'photo', 'replacement', 'photoReady', 'replacementReady', 'revised', 'documentFiles',
  'admittedProgram', 'withdrawal'];
const applicantFields = ['name', 'email', 'phone', 'school'];

export const demoOffer = { track: 'PBT', wave: 'Gelombang 2' };
export const registrationListLabel = 'Pendaftaran saya';
export const withdrawalListLabel = 'Undur diri';
export const requiredProgramChoices = 3;
export const registrationSummaryRoute = phase => phase === 'paid' ? 'bill' : phase;
export const applicantFrom = source => Object.fromEntries(
  applicantFields.filter(field => Object.hasOwn(source, field)).map(field => [field, source[field]])
);

const draftChoices = (choices = []) => Array.from({ length: requiredProgramChoices }, (_, index) => choices[index] ?? '');

export function registrationRecord(program, defaults, source = {}, id = null) {
  const choices = source.choices?.length ? [...source.choices] : [program];
  return {
    ...Object.fromEntries(recordFields.map(field => [field, source[field] ?? defaults[field]])),
    id,
    offer: { ...demoOffer, ...source.offer },
    choices: (source.phase ?? defaults.phase) === 'draft' ? draftChoices(choices) : choices,
    applicant: { ...applicantFrom(defaults), ...applicantFrom(source), ...source.applicant }
  };
}

export function loadRegistrations(saved, defaults) {
  if (saved.registrationVersion === 1) {
    const records = saved.registrations || {};
    for (const record of Object.values(records)) {
      if (record.phase === 'draft') record.choices = draftChoices(record.choices);
    }
    return records;
  }
  const records = {};
  const migrate = (program, source) => {
    if (!Object.hasOwn(programs, program)) return;
    const id = nextRegistrationId(records);
    records[id] = registrationRecord(program, defaults, { ...applicantFrom(saved), ...source }, id);
  };
  if (saved.programSelected || (saved.phase && saved.phase !== 'draft')) migrate(saved.program, saved);
  for (const [program, source] of Object.entries(saved.registrations || {})) {
    if (program !== saved.program && source?.phase) migrate(program, source);
  }
  return records;
}

export function nextRegistrationId(records) {
  return String(Math.max(firstNumber - 1, ...Object.keys(records).map(Number)) + 1);
}

export function registrationCodes(record) {
  const number = String(record.id ?? firstNumber).padStart(5, '0');
  return {
    registration: 'PMB-2026-' + number,
    invoice: 'INV-2026-' + number,
    account: '900 2026 ' + number
  };
}

export function validChoices(record) {
  const { choices } = record;
  return choices.length === requiredProgramChoices &&
    new Set(choices).size === choices.length && choices.every(slug => programs[slug]?.demoAdmission);
}

export function admittedProgram(record) {
  return programs[record.admittedProgram] ?? programs[record.choices[0]];
}

export function withdrawalPrograms(record) {
  if (record.withdrawal?.programs) return record.withdrawal.programs;
  const accepted = record.withdrawal?.program ?? (record.phase === 'accepted' ? admittedProgram(record)?.name : null);
  if (accepted) return { admitted: true, names: [accepted] };
  return {
    admitted: false,
    names: record.choices.filter(slug => Object.hasOwn(programs, slug)).map(slug => programs[slug].name)
  };
}

export function canRequestWithdrawal(record) {
  return Boolean(record.id && !record.withdrawal && ['waiting', 'revision', 'accepted'].includes(record.phase) &&
    withdrawalPrograms(record).names.length);
}

export function withdrawalStatus(record) {
  return record.withdrawal
    ? ['Pengunduran diri diajukan', 'warning', 'withdrawal', 'Lihat pengajuan']
    : ['Bisa diajukan', 'secondary', 'withdrawal', 'Ajukan pengunduran diri'];
}

export function registrationStatus(record) {
  if (record.withdrawal) return withdrawalStatus(record);
  const { phase, revised } = record;
  return {
    draft: ['Draf', 'secondary', 'form', 'Lanjutkan formulir'],
    bill: ['Menunggu pembayaran', 'warning', 'pay', 'Lihat tagihan'],
    paid: ['Perlu unggah berkas', 'default', 'upload', 'Lanjut unggah'],
    waiting: [revised ? 'Menunggu verifikasi ulang' : 'Menunggu verifikasi', 'default', 'waiting', 'Lihat ringkasan'],
    revision: ['Perlu revisi', 'warning', 'replace', 'Perbaiki dokumen'],
    accepted: ['Diterima', 'success', 'accepted', 'Lihat hasil'],
    declined: ['Tidak diterima', 'destructive', 'declined', 'Lihat hasil']
  }[phase];
}
