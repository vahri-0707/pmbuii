const basePath = new URL('../', import.meta.url).pathname;

export function sitePath(path) {
  return basePath + path.replace(/^\//, '');
}

export function appPathname() {
  return '/' + location.pathname.slice(basePath.length);
}
