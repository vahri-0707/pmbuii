export const examModes = [
  { value: 'onsite', label: 'Luring' },
  { value: 'online', label: 'Daring' }
];

// Keep the original IDs so paid registrations can still open their saved tickets.
const sessions = {
  first: { mode: 'onsite', date: 'Kamis, 19 November 2026', time: '09.00–11.00 WIB' },
  second: { mode: 'onsite', date: 'Jumat, 20 November 2026', time: '13.30–15.30 WIB' },
  'online-morning': { mode: 'online', date: 'Sabtu, 21 November 2026', time: '08.00 WIB' },
  'online-afternoon': { mode: 'online', date: 'Sabtu, 21 November 2026', time: '12.00 WIB' }
};

export function examOptions(offer) {
  return offer?.category === 'medicine' ? examModes.slice(0, 1) : examModes;
}

export function sessionsFor(mode) {
  return Object.entries(sessions)
    .filter(([, session]) => session.mode === mode)
    .map(([value, { date, time }]) => ({ value, label: date + ' · ' + time }));
}

export function examVenue(mode) {
  if (mode === 'onsite') return 'Kampus Terpadu UII';
  if (mode === 'online') return 'Ruang ujian daring';
  return '';
}

export function examSchedule(record) {
  const id = record.exam?.session;
  const session = Object.hasOwn(sessions, id) ? sessions[id] : null;
  if (!session || (record.exam.mode && record.exam.mode !== session.mode)) return null;
  const mode = examOptions(record.offer).find(option => option.value === session.mode);
  if (!mode) return null;
  return {
    mode: mode.value,
    label: mode.label,
    schedule: session.date + ' · ' + session.time,
    venue: examVenue(mode.value)
  };
}
