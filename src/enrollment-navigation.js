import { sitePath } from './site-path.js';

export const personalRegistrationPath = '/gateway/personal/registrasi';

const handoffKey = 'pmb-uii-demo:enrollment-gateway';

export function enrollmentAccess(value) {
  if (!value) return null;
  try {
    const url = new URL(value, location.origin);
    if (url.origin === location.origin && url.pathname.replace(/\/$/, '') === sitePath('/portal/daftar-ulang') &&
        /^\d+$/.test(url.searchParams.get('pendaftaran') ?? '')) return url;
  } catch { /* Use the standard Gateway flow for invalid return addresses. */ }
  return null;
}

export function enrollmentGatewayHref(enrollmentHref) {
  return sitePath('/gateway') + '?' + new URLSearchParams({ registrasi: enrollmentHref });
}

export function handoffToPersonalRegistration(enrollmentReturn) {
  const params = new URLSearchParams();
  for (const name of ['demo', 'jalur-demo', 'kembali', 'pendaftaran']) {
    if (enrollmentReturn.searchParams.has(name)) params.set(name, enrollmentReturn.searchParams.get(name));
  }
  const href = sitePath(personalRegistrationPath) + '?' + params;
  try {
    sessionStorage.setItem(handoffKey, href);
    return href;
  } catch {
    return null;
  }
}

export function consumeEnrollmentHandoff(href) {
  try {
    if (sessionStorage.getItem(handoffKey) !== href) return false;
    sessionStorage.removeItem(handoffKey);
    return true;
  } catch {
    return false;
  }
}
