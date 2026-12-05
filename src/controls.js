import { filledPmbIcon as icon } from './pmb-icons.js';

export { icon };

let sequence = 0;
let openChoice;

export function markRequired(label) {
  const marker = document.createElement('span');
  marker.className = 'required-mark';
  marker.setAttribute('aria-hidden', 'true');
  marker.textContent = ' *';
  (label.querySelector('.copy') ?? label).append(marker);
}

export function checkbox({ required = false } = {}) {
  const control = document.createElement('span');
  control.dataset.slot = 'checkbox';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.required = required;
  const indicator = document.createElement('span');
  indicator.dataset.slot = 'checkbox-indicator';
  indicator.setAttribute('aria-hidden', 'true');
  indicator.append(icon('check'));
  control.append(input, indicator);
  return { control, input };
}

export function iconButton(name, label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'field-icon';
  button.setAttribute('aria-label', label);
  button.append(icon(name));
  return button;
}

export function passwordToggle(input, accessibleName = 'kata sandi') {
  const toggle = iconButton('eye', 'Tampilkan ' + accessibleName);
  toggle.classList.add('password-toggle');
  toggle.append(icon('eyeOff'));
  toggle.setAttribute('aria-controls', input.id);
  toggle.addEventListener('click', event => {
    const visible = input.type === 'password';
    toggle.toggleAttribute('data-keyboard', event.detail === 0);
    input.type = visible ? 'text' : 'password';
    toggle.classList.toggle('revealed', visible);
    toggle.setAttribute('aria-label', (visible ? 'Sembunyikan ' : 'Tampilkan ') + accessibleName);
  });
  return toggle;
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
  trigger.dataset.slot = 'select-trigger';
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
  const optionLabel = option => option.label ?? option.value;

  function updateCaption() {
    const selected = spec.options.find(option => option.value === value);
    const display = selected ? optionLabel(selected) : spec.placeholder ?? value;
    if (caption) caption.textContent = display;
    trigger.toggleAttribute('data-placeholder', !selected && Boolean(spec.placeholder));
    trigger.setAttribute('aria-label', spec.label + ': ' + display);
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
    buttons = spec.options.map((option, i) => {
      const { value: optionValue, disabled, detail } = option;
      const row = document.createElement('div');
      row.id = id + '-' + i;
      row.className = 'choice-option';
      row.dataset.slot = 'select-item';
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(optionValue === value));
      if (disabled) row.setAttribute('aria-disabled', 'true');
      const text = document.createElement('span');
      text.className = 'choice-label';
      text.textContent = optionLabel(option);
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
    const dialog = trigger.closest('dialog[open]');
    (dialog ?? document.body).append(panel);
    dialog?.addEventListener('close', () => close(true), { signal });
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
    const find = text => enabled.find(i => optionLabel(spec.options[i]).toLocaleLowerCase('id').startsWith(text));
    const match = find(search) ?? find(k.toLocaleLowerCase('id'));
    typed = match === undefined ? '' : search;
    if (match !== undefined) focusOption(match);
    clearTimeout(typeTimer);
    typeTimer = setTimeout(() => { typed = ''; }, 550);
  });
  return trigger;
}
