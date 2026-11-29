const app = document.querySelector('#app');
const loading = document.querySelector('#page-loading');
const taskStatus = document.querySelector('#task-status');
const notice = document.querySelector('#notice');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let loadingTimer;
let noticeTimer;

export function allowsMotion(pointer) {
  return pointer && !reducedMotion.matches;
}

export function setTaskStatus(message) {
  taskStatus.textContent = message;
}

export function startPageLoad(motion) {
  app.setAttribute('aria-busy', 'true');
  loading.toggleAttribute('data-motion', motion);
  if (loadingTimer || loading.hasAttribute('data-visible')) return;
  loadingTimer = setTimeout(() => {
    loadingTimer = undefined;
    loading.setAttribute('data-visible', '');
    setTaskStatus('Memuat halaman…');
  }, 160);
}

export function finishPageLoad() {
  clearTimeout(loadingTimer);
  loadingTimer = undefined;
  loading.removeAttribute('data-visible');
  app.removeAttribute('aria-busy');
  setTaskStatus('');
}

export async function fetchJSON(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} saat memuat ${url}`);
  return response.json();
}

export function showLoadError(retry) {
  document.body.classList.remove('portal-open');
  const error = document.createElement('main');
  error.className = 'load-error';
  const title = document.createElement('h1');
  title.textContent = 'Halaman belum dapat dimuat';
  title.tabIndex = -1;
  const message = document.createElement('p');
  message.textContent = 'Coba muat ulang halaman untuk melanjutkan.';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'web-primary action-feedback';
  button.textContent = 'Coba lagi';
  button.addEventListener('click', event => {
    button.setAttribute('aria-disabled', 'true');
    button.textContent = 'Memuat…';
    retry(event.detail > 0);
  }, { once: true });
  error.append(title, message, button);
  app.replaceChildren(error);
  title.focus();
}

export function dismissNotice() {
  clearTimeout(noticeTimer);
  if (allowsMotion(notice.hasAttribute('data-motion'))) {
    noticeTimer = setTimeout(() => { notice.textContent = ''; }, 150);
  } else notice.textContent = '';
  notice.removeAttribute('data-visible');
}

export function announce(message, motion) {
  clearTimeout(noticeTimer);
  notice.toggleAttribute('data-motion', motion);
  notice.textContent = message;
  notice.setAttribute('data-visible', '');
  noticeTimer = setTimeout(dismissNotice, 3500);
}
