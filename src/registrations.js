import { programs } from './programs.js';
import { examSchedule } from './exam-scheduling.js';

const firstNumber = 842;
const recordFields = ['phase', 'paymentMethod', 'photo', 'replacement', 'photoReady', 'replacementReady', 'replacementUploaded', 'revised', 'documentFiles',
  'admittedProgram', 'withdrawal', 'enrollment', 'exam', 'recommendation', 'reportCard', 'legacyUpload', 'documentsSubmitted', 'supportingFiles', 'supportingFileIds', 'activityDates'];
const applicantFields = ['name', 'email', 'phone', 'school'];

export const demoOffer = { track: 'PBT', wave: 'Gelombang 2' };
export const reportTrack = 'Rapor Umum';
export const reportSemesters = [4, 5];
export const reportDocumentKinds = ['identity', 'graduation', 'report', 'photo'];
export const reportFileExamples = {
  identity: 'Identitas_contoh.pdf', graduation: 'Ijazah_contoh.pdf', report: 'Rapor_contoh.pdf', photo: 'Pas_foto_contoh.jpg'
};
export const demoPhoto = 'Foto_Nadia.jpg · 840 KB';
export const medicineProgram = 'kedokteran';
export const demoTracks = [demoOffer.track, reportTrack];
export const enrollmentDeadline = '27 November 2026, 23.59 WIB';
export const registrationListLabel = 'Pendaftaran saya';
export const withdrawalListLabel = 'Undur diri';
export const registrationSummaryRoute = phase => phase === 'paid' ? 'bill' : phase;
export const usesExamSelection = record => record.offer?.track === demoOffer.track;
export const usesReportSelection = record => Boolean(record.reportCard?.submittedAt);
export function reportDocumentLabel(record, kind) {
  if (record.documentFiles?.[kind]) return record.documentFiles[kind];
  if (kind === 'report' && record.reportCard?.file?.label) return record.reportCard.file.label;
  if (kind === 'photo' && record.photo && (record.photoReady || record.photo !== demoPhoto)) return record.photo;
  if (record.reportCard?.sampleFiles?.includes(kind)) return reportFileExamples[kind];
}

export function canCompleteReport(record) {
  if (record.phase !== 'waiting' || record.withdrawal || !usesReportSelection(record)) return false;
  const grades = Object.values(record.reportCard.subjectGrades ?? {});
  return grades.length !== 4 || grades.some(values => reportSemesters.some(semester => reportGrade(values, semester) === '')) ||
    reportDocumentKinds.some(kind => !reportDocumentLabel(record, kind));
}
export function reportGrade(values, semester) {
  return values?.[values.length > reportSemesters.length ? semester - 1 : reportSemesters.indexOf(semester)] ?? '';
}
export const applicantFrom = source => Object.fromEntries(
  applicantFields.filter(field => Object.hasOwn(source, field)).map(field => [field, source[field]])
);

const currency = new Intl.NumberFormat('id-ID');
export const rupiah = amount => 'Rp' + currency.format(amount);
export const programTracks = slug => slug === medicineProgram ? [demoOffer.track] : demoTracks;
export const applicationFee = offer => rupiah(offer?.fee ?? 300000);
export function programChoiceLimits(offer) {
  if (offer?.category === 'medicine') return { min: 1, max: 1 };
  return { min: 1, max: 3 };
}

export function programChoiceAllowed(slug, offer) {
  return Boolean(programs[slug]?.demoAdmission && ((slug === medicineProgram) === (offer?.category === 'medicine')));
}

export function programOffer(slug, track = demoOffer.track) {
  return {
    ...demoOffer, track: programTracks(slug).includes(track) ? track : demoOffer.track,
    ...(slug === medicineProgram && { category: 'medicine', fee: 450000 })
  };
}

function normalizeDraft(record) {
  const { max } = programChoiceLimits(record.offer);
  record.choices = Array.from({ length: max }, (_, index) => record.choices[index] ?? '');
  delete record.choiceCount;
  return record;
}

export function registrationRecord(program, defaults, source = {}, id = null) {
  const choices = source.choices?.length ? [...source.choices] : [program];
  const record = {
    ...Object.fromEntries(recordFields.map(field => [field, source[field] ?? defaults[field]])),
    id,
    offer: { ...demoOffer, ...source.offer },
    choices,
    applicant: { ...applicantFrom(defaults), ...applicantFrom(source), ...source.applicant }
  };
  if (record.phase !== 'draft') return record;
  record.offer = { ...programOffer(choices[0]), ...source.offer };
  return normalizeDraft(record);
}

export function loadRegistrations(saved, defaults) {
  if (saved.registrationVersion === 1) {
    const records = saved.registrations || {};
    for (const record of Object.values(records)) {
      if (record.phase === 'draft') {
        record.offer = { ...programOffer(record.choices?.[0]), ...record.offer };
        record.choices ??= [];
        normalizeDraft(record);
      }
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
    enrollment: 'REG-2026-' + number,
    account: '900 2026 ' + number
  };
}

export function validChoices(record) {
  const { choices, offer } = record;
  const { min, max } = programChoiceLimits(offer);
  const selected = choices.filter(Boolean);
  return choices.length >= min && choices.length <= max &&
    choices.slice(0, min).every(Boolean) &&
    new Set(selected).size === selected.length && selected.every(slug => programChoiceAllowed(slug, offer));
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

export function usesCbtFlow(record) {
  return usesExamSelection(record) && record.offer.category !== 'medicine' && !record.legacyUpload;
}

export function createCbtRecommendation(record) {
  const alternatives = Object.keys(programs).filter(slug => programChoiceAllowed(slug, record.offer) && !record.choices.includes(slug));
  return { programs: alternatives.slice(0, 3), expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() };
}

export function activeCbtRecommendation(record) {
  const offer = record.recommendation;
  return record.phase === 'declined' && usesCbtFlow(record) && !record.withdrawal &&
    offer?.programs?.length && Date.parse(offer.expiresAt) > Date.now() ? offer : null;
}

export function cbtStatus(record) {
  if (!usesExamSelection(record) || !['paid', 'waiting'].includes(record.phase)) return null;
  if (record.exam?.completedAt) return {
    label: 'Menunggu hasil seleksi', action: 'Lihat ringkasan',
    description: 'Pantau pengumuman hasil ujian di ringkasan pendaftaran.'
  };
  if (!usesCbtFlow(record)) return null;
  const session = examSchedule(record);
  if (session) return {
    label: 'Persiapan ujian', action: 'Kartu ujian',
    description: session.mode === 'online' ? 'Siapkan kartu ujian dan masuk ke ruang daring sesuai jadwal.'
      : 'Cetak kartu ujian dan datang ke lokasi ujian sesuai jadwal.'
  };
  return {
    label: 'Perlu pilih jadwal ujian', action: 'Pilih jadwal ujian',
    description: 'Pilih sesi untuk melanjutkan ke persiapan ujian.'
  };
}

export function registrationPaymentTask(record) {
  const exam = cbtStatus(record);
  if (exam) return { route: 'bill', status: exam.label, action: exam.action, title: exam.label, description: exam.description };
  if (record.offer?.track === reportTrack && !record.legacyUpload) return {
    route: 'report-card', status: 'Perlu isi data rapor', action: 'Isi nilai rapor',
    title: 'Lengkapi data rapor', description: 'Isi nilai semester 4 dan 5, lalu unggah berkas persyaratan.'
  };
  return {
    route: 'upload', status: 'Perlu unggah berkas', action: 'Lanjut unggah berkas',
    title: 'Unggah dokumen persyaratan', description: 'Lengkapi dan kirim berkas untuk diverifikasi.'
  };
}

export function registrationStatus(record) {
  if (record.withdrawal) return withdrawalStatus(record);
  const { phase, revised } = record;
  if (phase === 'paid') {
    const { status, route, action } = registrationPaymentTask(record);
    return [status, 'default', action === 'Kartu ujian' ? 'exam' : route, action];
  }
  if (phase === 'waiting') {
    const exam = cbtStatus(record);
    if (exam) return [exam.label, 'default', exam.action === 'Kartu ujian' ? 'exam' : 'waiting', exam.action];
  }
  if (phase === 'revision' && usesReportSelection(record)) {
    return ['Perlu revisi', 'warning', 'report-card', 'Perbaiki rapor'];
  }
  if (phase === 'accepted' && usesCbtFlow(record) && !record.enrollment?.paid) {
    return ['Diterima', 'success', 'enrollment', 'Biaya pendidikan'];
  }
  if (phase === 'declined' && usesCbtFlow(record)) {
    return activeCbtRecommendation(record)
      ? ['Ada rekomendasi', 'warning', 'declined', 'Pilih rekomendasi']
      : ['Tidak diterima', 'destructive', 'result-letter', 'Surat hasil'];
  }
  return {
    draft: ['Draf', 'secondary', 'form', 'Lanjutkan formulir'],
    bill: ['Menunggu pembayaran', 'warning', 'pay', 'Lihat tagihan'],
    waiting: [revised ? 'Menunggu verifikasi ulang' : 'Menunggu verifikasi', 'default', 'waiting', 'Lihat ringkasan'],
    revision: ['Perlu revisi', 'warning', 'replace', 'Perbaiki dokumen'],
    accepted: ['Diterima', 'success', 'enrollment', record.enrollment?.submittedAt ? 'Lihat daftar ulang' : 'Daftar ulang'],
    declined: ['Tidak diterima', 'destructive', 'declined', 'Lihat hasil']
  }[phase];
}

export function registrationNextStep(record) {
  if (record.withdrawal) return 'Pantau pengajuan undur diri.';
  if (record.phase === 'paid') return registrationPaymentTask(record).description;
  if (record.phase === 'revision' && usesReportSelection(record)) return 'Periksa nilai dan kirim ulang rapor.';
  const exam = cbtStatus(record);
  if (exam) return exam.description;
  if (record.phase === 'accepted') {
    if (record.enrollment?.submittedAt) return 'Tunggu verifikasi data daftar ulang.';
    if (record.enrollment?.gatewayReady) return 'Isi data dan unggah berkas di UII Personal.';
    if (record.enrollment?.paid) return 'Verifikasi akun di UII Gateway untuk membuka UII Personal.';
    return usesCbtFlow(record) ? 'Lihat surat hasil dan bayar biaya pendidikan. Setelah lunas, lanjutkan daftar ulang.'
      : 'Bayar tagihan daftar ulang.';
  }
  if (record.phase === 'declined' && usesCbtFlow(record)) {
    return activeCbtRecommendation(record) ? 'Pilih satu program studi rekomendasi sebelum penawaran berakhir.' : 'Selesai. Lihat surat hasil seleksi.';
  }
  return {
    draft: 'Lengkapi formulir untuk membuat tagihan.',
    bill: 'Bayar tagihan formulir.',
    waiting: record.revised ? 'Tunggu hasil verifikasi ulang.' : 'Tunggu hasil verifikasi berkas.',
    revision: 'Ganti berkas yang diminta dan kirim ulang.',
    declined: 'Tinjau hasil seleksi dan pilihan jalur lain.'
  }[record.phase];
}
