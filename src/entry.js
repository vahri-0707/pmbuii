import { finishPageLoad, showLoadError, startPageLoad } from './feedback.js';
import { mountDemoLinks } from './demo.js';
import { appPathname, sitePath } from './site-path.js';

const gateway = /^\/gateway(?:\/|$)/.test(appPathname());
startPageLoad(true);

try {
  if (gateway) {
    await import('./gateway.js');
    finishPageLoad();
  } else {
    mountDemoLinks([[sitePath('/gateway'), 'Portal Gateway'], [sitePath('/gateway/state'), 'State Gateway']]);
    await import('./app.js');
  }
} catch (error) {
  finishPageLoad();
  showLoadError(() => location.reload());
  console.error(error);
}
