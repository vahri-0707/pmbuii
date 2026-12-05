import { icon, iconButton } from './controls.js';
import { allowsMotion } from './feedback.js';

export function mountMobileNavigation(stage, { label, groups, footer, linkFor, canOpen }) {
  const header = stage.querySelector(':scope > header');
  const brand = header?.querySelector(':scope > :is([data-layer="PMB / Brand"], [data-layer="Brand / UII resmi HD"])');
  if (!brand) return;

  const trigger = iconButton('menu', 'Buka navigasi');
  trigger.classList.add('mobile-nav-toggle', 'action-feedback');
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-controls', 'mobile-navigation');
  trigger.setAttribute('aria-expanded', 'false');
  header.querySelector('[data-layer="Buka navigasi"]')?.remove();
  brand.before(trigger);

  const drawer = document.createElement('dialog');
  drawer.id = 'mobile-navigation';
  drawer.className = 'mobile-drawer';
  drawer.dataset.slot = 'sheet-content';
  drawer.setAttribute('aria-label', label);
  const drawerHeader = document.createElement('header');
  drawerHeader.className = 'mobile-drawer-header';
  const logo = (brand.querySelector('[data-layer^="Logo UII resmi HD"]') ?? brand).cloneNode(true);
  brand.remove();
  logo.classList.add('mobile-drawer-brand');
  logo.setAttribute('role', 'img');
  logo.setAttribute('aria-label', 'Universitas Islam Indonesia');
  const close = iconButton('close', 'Tutup menu');
  close.classList.add('mobile-nav-toggle', 'action-feedback');
  close.autofocus = true;
  drawerHeader.append(logo, close);

  const nav = document.createElement('nav');
  nav.className = 'mobile-drawer-nav';
  nav.setAttribute('aria-label', label);
  for (const group of groups) {
    const list = document.createElement('ul');
    list.setAttribute('role', 'list');
    if (group.label) {
      const title = document.createElement('p');
      title.dataset.slot = 'overline';
      title.textContent = group.label;
      nav.append(title);
      list.setAttribute('aria-label', group.label);
    }
    for (const item of group.items) {
      const row = document.createElement('li');
      row.append(menuLink(item, 'mobile-drawer-link'));
      list.append(row);
    }
    nav.append(list);
  }

  drawer.append(drawerHeader, nav);
  if (footer.length) {
    const drawerFooter = document.createElement('footer');
    drawerFooter.className = 'mobile-drawer-footer';
    for (const item of footer) {
      const link = menuLink(item, item.primary ? 'web-primary' : 'review-edit');
      drawerFooter.append(link);
    }
    drawer.append(drawerFooter);
  }
  stage.append(drawer);

  function menuLink(item, className) {
    const link = item.href ? document.createElement('a') : linkFor(item.route);
    if (item.href) {
      link.href = item.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    link.classList.add(className, 'action-feedback');
    if (item.current) link.setAttribute('aria-current', item.current);
    link.append(icon(item.icon), item.label);
    return link;
  }

  function dismiss(pointer) {
    if (!drawer.open) return;
    drawer.toggleAttribute('data-motion', allowsMotion(pointer));
    drawer.close();
    trigger.setAttribute('aria-expanded', 'false');
    trigger.focus({ preventScroll: true });
  }

  trigger.addEventListener('click', event => {
    if (drawer.open || !canOpen()) return;
    drawer.toggleAttribute('data-motion', allowsMotion(event.detail > 0));
    drawer.showModal();
    trigger.setAttribute('aria-expanded', 'true');
  });
  close.addEventListener('click', event => dismiss(event.detail > 0));
  drawer.addEventListener('cancel', event => {
    event.preventDefault();
    dismiss(false);
  });
  drawer.addEventListener('click', event => {
    if (event.target === drawer && event.clientX >= drawer.getBoundingClientRect().right) dismiss(true);
    const link = event.target.closest('a');
    if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) dismiss(event.detail > 0);
  });
  return trigger;
}
