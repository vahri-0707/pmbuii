const paths = {
  check: ['m5 12 4 4L19 6'],
  arrowRight: ['M5 12h14m-7-7 7 7-7 7'],
  bell: ['M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9', 'M10 21a2.5 2.5 0 0 0 4 0'],
  copy: ['M8 8h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2Z', 'M16 4V3H5a2 2 0 0 0-2 2v11h1'],
  eye: ['M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z', 'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'],
  eyeOff: ['m3 3 18 18', 'M9.8 6.2A12 12 0 0 1 12 6c6.4 0 10 6 10 6a14 14 0 0 1-3 3.4', 'M6.5 7.5A15 15 0 0 0 2 12s3.6 6 10 6a11 11 0 0 0 4.2-.8'],
  close: ['m6 6 12 12M18 6 6 18'],
  restart: ['M3 12a9 9 0 1 1 2.7 6.4', 'M3 4v8h8'],
  layers: ['m12 3 9 5-9 5-9-5 9-5Z', 'm3 12 9 5 9-5', 'm3 16 9 5 9-5'],
  file: ['M13 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9l-6-6Z', 'M13 3v6h6M8 13h8m-8 4h5']
};
let sequence = 0;
let openChoice;

export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.5');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  for (const d of paths[name]) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

export function iconButton(name, label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'field-icon';
  button.setAttribute('aria-label', label);
  button.append(icon(name));
  return button;
}

export function closeChoices() {
  openChoice?.close(true);
}

export function selectMenu(field, spec, onSelect) {
  const control = field.querySelector('[data-layer="Input control"]');
  if (!control) return;
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = control.className + ' choice-trigger';
  trigger.style.cssText = control.style.cssText;
  trigger.dataset.control = spec.name;
  trigger.setAttribute('role', 'combobox');
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.replaceChildren(...control.childNodes);
  control.replaceWith(trigger);
  const caption = trigger.querySelector('.copy');
  const id = 'pmb-choice-' + ++sequence;
  trigger.setAttribute('aria-controls', id);

  let value = spec.value;
  let panel;
  let buttons = [];
  let focused = -1;
  let events;
  let typed = '';
  let typeTimer;
  const menu = { close };
  const enabled = spec.options.map((option, index) => option.disabled ? -1 : index).filter(index => index >= 0);

  function updateCaption() {
    if (caption) caption.textContent = value;
    trigger.setAttribute('aria-label', spec.label + ': ' + value);
    buttons.forEach((button, i) => button.setAttribute('aria-selected', String(spec.options[i].value === value)));
  }
  updateCaption();

  function position() {
    const rect = trigger.getBoundingClientRect();
    const viewport = window.visualViewport;
    const topEdge = viewport?.offsetTop || 0;
    const bottomEdge = topEdge + (viewport?.height || innerHeight);
    const width = document.documentElement.clientWidth;
    if (!trigger.isConnected || rect.bottom < topEdge || rect.top > bottomEdge) { close(true); return; }
    const gap = 6;
    const availableBelow = bottomEdge - rect.bottom - 12;
    const availableAbove = rect.top - topEdge - 12;
    const above = availableBelow < Math.min(panel.scrollHeight, 240) && availableAbove > availableBelow;
    const menuWidth = Math.min(Math.max(rect.width, 208), width - 24);
    const left = Math.max(12, Math.min(rect.left, width - menuWidth - 12));
    panel.style.left = left + 'px';
    panel.style.width = menuWidth + 'px';
    panel.style.maxHeight = Math.max(48, Math.min(288, (above ? availableAbove : availableBelow) - gap)) + 'px';
    panel.style.top = above ? 'auto' : rect.bottom + gap + 'px';
    panel.style.bottom = above ? innerHeight - rect.top + gap + 'px' : 'auto';
    panel.dataset.side = above ? 'top' : 'bottom';
  }

  function focusOption(index, reveal = true) {
    if (!enabled.includes(index)) return;
    focused = index;
    buttons.forEach((button, i) => button.toggleAttribute('data-highlight', i === index));
    trigger.setAttribute('aria-activedescendant', buttons[index].id);
    if (reveal) {
      const item = buttons[index];
      if (item.offsetTop < panel.scrollTop) panel.scrollTop = item.offsetTop;
      else if (item.offsetTop + item.offsetHeight > panel.scrollTop + panel.clientHeight) {
        panel.scrollTop = item.offsetTop + item.offsetHeight - panel.clientHeight;
      }
    }
  }

  function show(keyboard = false, highlight = keyboard ? enabled.find(i => spec.options[i].value === value) ?? enabled[0] : -1) {
    closeChoices();
    trigger.toggleAttribute('data-keyboard', keyboard);
    events = new AbortController();
    const { signal } = events;
    openChoice = menu;
    panel = document.createElement('div');
    panel.id = id;
    panel.className = 'choice-menu';
    panel.dataset.instant = String(keyboard);
    panel.setAttribute('role', 'listbox');
    panel.setAttribute('aria-label', spec.label);
    buttons = spec.options.map(({ value: optionValue, disabled, detail }, i) => {
      const row = document.createElement('div');
      row.id = id + '-' + i;
      row.className = 'choice-option';
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(optionValue === value));
      if (disabled) row.setAttribute('aria-disabled', 'true');
      const text = document.createElement('span');
      text.className = 'choice-label';
      text.textContent = optionValue;
      if (detail) {
        const note = document.createElement('small');
        note.textContent = detail;
        text.append(note);
      }
      row.append(text, icon('check'));
      row.addEventListener('pointermove', event => { if (event.pointerType === 'mouse') focusOption(i, false); });
      row.addEventListener('click', () => choose(i));
      return row;
    });
    panel.append(...buttons);
    panel.addEventListener('pointerdown', event => { if (event.pointerType === 'mouse') event.preventDefault(); });
    document.body.append(panel);
    position();
    if (!panel) return;
    trigger.setAttribute('aria-expanded', 'true');
    if (highlight >= 0) focusOption(highlight);
    else focused = -1;
    const popup = panel;
    requestAnimationFrame(() => { if (panel === popup) popup.dataset.open = 'true'; });
    document.addEventListener('pointerdown', event => {
      if (!trigger.contains(event.target) && !panel.contains(event.target)) close();
    }, { signal, capture: true });
    window.addEventListener('resize', position, { signal });
    window.visualViewport?.addEventListener('resize', position, { signal });
    window.addEventListener('scroll', event => { if (event.target !== panel) position(); }, { signal, capture: true, passive: true });
  }

  function close(instant = false) {
    if (!panel) return;
    const previous = panel;
    panel = null;
    previous.removeAttribute('id');
    previous.setAttribute('aria-hidden', 'true');
    previous.dataset.instant = String(instant);
    previous.dataset.open = 'false';
    trigger.toggleAttribute('data-keyboard', instant);
    trigger.setAttribute('aria-expanded', 'false');
    trigger.removeAttribute('aria-activedescendant');
    events.abort();
    clearTimeout(typeTimer);
    typed = '';
    if (openChoice === menu) openChoice = undefined;
    if (instant || matchMedia('(prefers-reduced-motion: reduce)').matches) previous.remove();
    else setTimeout(() => previous.remove(), 135);
  }

  function choose(index, keyboard = false) {
    if (!enabled.includes(index)) return;
    const next = spec.options[index].value;
    close(keyboard);
    trigger.focus({ preventScroll: true });
    if (next !== value) {
      value = next;
      updateCaption();
      onSelect(next, !keyboard);
    }
  }

  trigger.addEventListener('click', event => { if (panel) close(event.detail === 0); else show(event.detail === 0); });
  trigger.addEventListener('keydown', event => {
    const k = event.key;
    if (panel && k === 'Tab') { close(true); return; }
    if (panel && k === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (k === 'Enter' || k === ' ') {
      event.preventDefault();
      if (panel) choose(focused < 0 ? enabled[0] : focused, true);
      else show(true);
      return;
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(k)) {
      event.preventDefault();
      if (!panel) { show(true, k === 'ArrowUp' || k === 'End' ? enabled.at(-1) : enabled[0]); return; }
      const current = enabled.indexOf(focused);
      const next = k === 'Home' ? 0 : k === 'End' ? enabled.length - 1
        : current < 0 ? (k === 'ArrowUp' ? enabled.length - 1 : 0)
        : Math.max(0, Math.min(enabled.length - 1, current + (k === 'ArrowDown' ? 1 : -1)));
      focusOption(enabled[next]);
      return;
    }
    if (k.length !== 1 || event.altKey || event.ctrlKey || event.metaKey) return;
    const search = typed + k.toLocaleLowerCase('id');
    if (!panel) show(true);
    if (!panel) return;
    const find = text => enabled.find(i => spec.options[i].value.toLocaleLowerCase('id').startsWith(text));
    const match = find(search) ?? find(k.toLocaleLowerCase('id'));
    typed = match === undefined ? '' : search;
    if (match !== undefined) focusOption(match);
    clearTimeout(typeTimer);
    typeTimer = setTimeout(() => { typed = ''; }, 550);
  });
}
