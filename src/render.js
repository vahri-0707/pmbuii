import { sitePath } from './site-path.js';
import { filledPmbIcon } from './pmb-icons.js';

const svgNS = 'http://www.w3.org/2000/svg';
const weights = { Regular: 400, Medium: 500, Semibold: 600, Bold: 700, Heavy: 800, Black: 900 };
const px = n => n + 'px';
const align = { s: 'flex-start', c: 'center', e: 'flex-end', b: 'space-between' };
const spacing = { 16: 12, 18: 14, 20: 14, 24: 16, 28: 20, 32: 20, 36: 24, 40: 24, 48: 28, 56: 32, 64: 36 };
const compact = value => spacing[value] ?? value;
const typeScale = { 12: 'caption', 14: 'label', 16: 'body', 18: 'card', 20: 'card', 24: 'section', 28: 'subtitle', 36: 'page' };
const paints = {
  'rgba(255,255,255,1)': 'var(--card)',
  'rgba(246,247,250,1)': 'var(--background)',
  'rgba(241,243,246,1)': 'var(--sidebar)',
  'rgba(237,243,251,1)': 'var(--accent)',
  'rgba(228,239,253,1)': 'var(--accent)',
  'rgba(11,54,146,1)': 'var(--primary)',
  'rgba(220,225,232,1)': 'var(--border)',
  'rgba(233,246,240,1)': 'var(--success-soft)',
  'rgba(255,243,232,1)': 'var(--warning-soft)',
  'rgba(255,240,241,1)': 'var(--destructive-soft)'
};
const inks = {
  'rgba(39,39,39,1)': 'var(--foreground)',
  'rgba(6,0,119,1)': 'var(--foreground)',
  'rgba(83,89,99,1)': 'var(--muted-foreground)',
  'rgba(11,54,146,1)': 'var(--primary)',
  'rgba(18,99,69,1)': 'var(--success)',
  'rgba(148,68,12,1)': 'var(--warning)',
  'rgba(163,40,54,1)': 'var(--destructive)'
};
const designGlyphs = {
  'arrow-right': 'arrowRight',
  bell: 'bell',
  'building-2': 'bank',
  calendar: 'calendar',
  check: 'check',
  'chevron-down': 'chevronDown',
  'chevron-left': 'chevronLeft',
  'chevron-right': 'chevronRight',
  'circle-help': 'help',
  clock: 'clock',
  copy: 'copy',
  'file-text': 'note',
  'graduation-cap': 'graduationCap',
  house: 'home',
  mail: 'mail',
  menu: 'menu',
  search: 'search',
  'shield-check': 'shieldCheck',
  'sliders-horizontal': 'sliders',
  'triangle-alert': 'triangleAlert',
  upload: 'upload',
  wallet: 'wallet',
  x: 'close'
};

function replacementGlyph(name, parents) {
  if (!name.startsWith('Icon / ')) return null;
  const [, glyph] = name.split(' / ');
  const parent = parents[0]?.[1];
  const group = parents[1]?.[1];
  if (glyph === 'file-text' && parent !== 'Formulir pendaftaran' &&
      ['Desktop / Sidebar', 'Pendaftaran / grup', 'Informasi / grup'].includes(group)) return 'attachment';
  return designGlyphs[glyph];
}

export function flatten(root, predicate) {
  const result = [];
  function visit(node) {
    if (predicate(node)) result.push(node);
    node[5]?.forEach(visit);
  }
  visit(root);
  return result;
}

export function firstText(node) {
  return flatten(node, layer => layer[2] === 'TEXT')[0]?.[4].t?.replaceAll('\n', ' ') ?? '';
}

function pin(element, parentSize, edge, size, constraint, horizontal) {
  const [start, end, extent] = horizontal ? ['left', 'right', 'width'] : ['top', 'bottom', 'height'];
  const remaining = parentSize - edge - size;
  if (constraint === 'f') {
    Object.assign(element.style, { [start]: px(edge), [end]: px(remaining), [extent]: 'auto' });
  } else if (constraint === 'e') {
    element.style[end] = px(remaining);
  } else if (constraint === 'c') {
    element.style[start] = 'calc(50% + ' + px(edge - parentSize / 2) + ')';
  } else if (constraint === 'p' && parentSize) {
    element.style[start] = edge / parentSize * 100 + '%';
    element.style[extent] = size / parentSize * 100 + '%';
  } else {
    element.style[start] = px(edge);
  }
}

function layoutBox(element, node, parent) {
  const [, , type, [x, y, w, h], data] = node;
  const [[width, height, positioning, textResize, xPin, yPin] = [], layout] = data.l ?? [];
  const parentLayout = parent?.[4].l?.[1];
  const inFlow = !!parentLayout && positioning !== 'a' && type !== 'GROUP';
  element.style.width = px(w);
  element.style.height = px(h);
  if (!parent) {
    element.style.width = '100%';
    element.style.height = 'auto';
  } else if (inFlow) {
    element.classList.add('in-flow');
    const row = parentLayout[0] === 'r';
    if (width === 'f') {
      element.style.width = row ? '0' : '100%';
      if (row) element.style.flex = w + ' 1 0px';
    } else if (width === 'h' || (type === 'TEXT' && textResize === 'w')) {
      element.style.width = 'max-content';
      if (row) element.style.flex = '0 1 auto';
    } else if (row) {
      element.style.flexShrink = '0';
    }
    if (height === 'h' || (type === 'TEXT' && ['h', 'w'].includes(textResize))) element.style.height = 'auto';
    if (height === 'f') {
      element.style.height = 'auto';
      if (row) element.style.alignSelf = 'stretch';
      else element.style.flex = '1 1 0px';
    }
  } else {
    pin(element, parent[3][2], type === 'GROUP' ? 0 : x, w, xPin, true);
    pin(element, parent[3][3], type === 'GROUP' ? 0 : y, h, yPin, false);
  }
  if (layout && (layout[0] === 'c' || layout[0] === 'r')) {
    const [mode, gap, top, right, bottom, left, primary, cross, wrap, lineGap, strokeInside] = layout;
    const border = strokeInside && data.stroke?.[2] === 'INSIDE' ? data.stroke[1] : 0;
    element.style.display = 'flex';
    element.style.flexDirection = mode === 'c' ? 'column' : 'row';
    element.style.justifyContent = align[primary] || 'flex-start';
    element.style.alignItems = align[cross] || 'flex-start';
    element.style.padding = [top, right, bottom, left].map(side => px(compact(side) + border)).join(' ');
    if (primary !== 'b') element.style.gap = px(compact(Math.max(gap, 0)));
    if (wrap === 'w') {
      element.style.flexWrap = 'wrap';
      element.style.rowGap = px(compact(lineGap));
    }
  }
  if (data.clip && !layout && parent) element.style.overflow = 'hidden';
}

function boxStyle(element, node, parent) {
  const data = node[4];
  const componentSurface = ['button', 'link', 'card', 'badge', 'input-group', 'select-trigger'].includes(element.dataset.slot);
  layoutBox(element, node, parent);
  if (data.o != null) element.style.opacity = data.o;
  if (data.rot) {
    element.style.transformOrigin = 'top left';
    element.style.transform = 'rotate(' + -data.rot + 'deg)';
  }
  if (data.rad && !componentSurface) {
    element.style.borderRadius = Array.isArray(data.rad)
      ? data.rad.map(px).join(' ')
      : typeof data.rad === 'string' ? data.rad : px(data.rad > 24 ? data.rad : Math.min(data.rad, 10));
  }
  if (data.bg?.length && !data.paths && !componentSurface) {
    const color = data.bg.find(paint => paint.startsWith('rgba'));
    if (color) element.style.backgroundColor = paints[color] || color;
    const layers = data.bg.filter(paint => !paint.startsWith('rgba')).reverse();
    const backgrounds = layers.map(paint => {
      if (!paint.startsWith('img:')) return paint;
      const [, hash, mode] = paint.split(':');
      const size = mode === 'FIT' ? 'contain' : mode === 'FILL' ? 'cover' : '100% 100%';
      return 'url("' + sitePath('/assets/' + hash + '.png') + '") center / ' + size + ' no-repeat';
    });
    if (backgrounds.length) {
      element.style.background = backgrounds.join(', ');
      if (color) element.style.backgroundColor = paints[color] || color;
    }
  }
  const shadows = (data.shadow || []).map(([inside, lx, ly, blur, spread, color]) =>
    [inside ? 'inset' : '', px(lx), px(ly), px(blur), px(spread), color].filter(Boolean).join(' ')
  );
  if (data.stroke && !componentSurface) {
    const [paint, width, align] = data.stroke;
    const color = paints[paint] || paint;
    if (align === 'OUTSIDE') shadows.push('0 0 0 ' + px(width) + ' ' + color);
    else if (align === 'CENTER') {
      shadows.push('0 0 0 ' + px(width / 2) + ' ' + color);
      shadows.push('inset 0 0 0 ' + px(width / 2) + ' ' + color);
    } else shadows.push('inset 0 0 0 ' + px(width) + ' ' + color);
  }
  if (shadows.length) element.style.boxShadow = shadows.join(', ');
}

function textStyle(element, style, roleOverride) {
  if (!style) return;
  const [size, weight, line, align, vertical, tracking, decoration, color] = style;
  const role = roleOverride ?? typeScale[size];
  element.style.fontSize = role ? 'var(--text-' + role + ')' : px(size);
  element.style.fontWeight = weights[weight] ?? 400;
  element.style.lineHeight = role ? 'var(--leading-' + role + ')' : line ? px(line) : 'normal';
  element.style.letterSpacing = px(tracking);
  if (align) element.style.textAlign = align.toLowerCase();
  if (vertical) element.style.alignItems = { TOP: 'flex-start', CENTER: 'center', BOTTOM: 'flex-end' }[vertical] ?? 'flex-start';
  if (decoration === 'UNDERLINE') element.style.textDecoration = 'underline';
  if (decoration === 'STRIKETHROUGH') element.style.textDecoration = 'line-through';
  if (color) element.style.color = inks[color] || color;
}

function applyComponentSlot(element, node, choice) {
  const [, name, type, , data] = node;
  const fill = data.bg?.find(paint => paint.startsWith('rgba'));
  if (name.startsWith('Action / ') && type !== 'TEXT') {
    element.dataset.slot = 'button';
    element.dataset.variant = fill === 'rgba(11,54,146,1)' ? 'default'
      : fill === 'rgba(197,34,51,1)' ? 'destructive'
      : fill === 'rgba(237,243,251,1)' ? 'secondary'
      : data.stroke ? 'outline' : 'ghost';
  } else if (name.startsWith('Badge / ') && name !== 'Badge / Jumlah notifikasi') {
    element.dataset.slot = 'badge';
    const tone = name.slice('Badge / '.length).split('-')[0];
    element.dataset.variant = { blue: 'default', gold: 'gold', success: 'success', warning: 'warning', error: 'destructive' }[tone] || 'secondary';
  } else if (name === 'Input control') {
    element.dataset.slot = 'input-group';
  } else if (choice) {
    element.dataset.slot = 'field';
  } else if (name === 'Divider') {
    element.dataset.slot = 'separator';
  } else if (data.l?.[1] && fill === 'rgba(255,255,255,1)' && data.stroke && data.rad >= 10) {
    element.dataset.slot = 'card';
  } else if (data.l?.[1] && node[5]?.some(child => child[1] === 'Message title')) {
    element.dataset.slot = 'alert';
    if (fill === 'rgba(255,243,232,1)') element.style.setProperty('--alert-fg', 'var(--warning)');
    if (fill === 'rgba(255,240,241,1)') element.style.setProperty('--alert-fg', 'var(--destructive)');
  }
}

function vector(node) {
  const data = node[4];
  const [, , w, h] = node[3];
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', 'art');
  svg.style.width = px(Math.max(w, 1));
  svg.style.height = px(Math.max(h, 1));
  svg.setAttribute('viewBox', '0 0 ' + Math.max(w, 1) + ' ' + Math.max(h, 1));
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  for (const entry of data.paths) {
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', entry.data);
    path.setAttribute('fill-rule', entry.windingRule === 'EVENODD' ? 'evenodd' : 'nonzero');
    path.setAttribute('fill', entry.windingRule === 'NONE' ? 'none' : data.bg?.[0] ?? 'none');
    if (data.st?.[0]) {
      path.setAttribute('stroke', data.st[0]);
      path.setAttribute('stroke-width', data.sw ?? 1);
      path.setAttribute('stroke-linecap', ['ROUND', 'SQUARE'].includes(data.sc) ? data.sc.toLowerCase() : 'butt');
      path.setAttribute('stroke-linejoin', (data.sj || 'MITER').toLowerCase());
    }
    svg.append(path);
  }
  return svg;
}

function textTag(node) {
  const [, name, , , data] = node;
  const size = data.f?.[0] ?? 0;
  if (size >= 28 && !name.includes('number')) return 'h1';
  const numericValue = /^(?:Rp\s*)?[\d.,/\s]+$/.test(data.t);
  if (size >= 18 && size <= 24 && !numericValue) return 'h2';
  return 'div';
}

function isOverline(node, parent) {
  const group = parent?.[1];
  if (group === 'Label grup' || group === 'Informasi / label') return true;
  if (group === 'Bank account') return node[1] === 'Transfer virtual account';
  if (group !== 'Section heading' && group !== 'Judul dan konteks') return false;
  const [label, heading] = parent[5];
  return label === node && heading?.[2] === 'TEXT' && textTag(heading) === 'h1';
}

function textContent(element, data, value) {
  const copy = document.createElement('span');
  copy.className = 'copy';
  if (data.sp && value === data.t) {
    for (const [part, style] of data.sp) {
      const span = document.createElement('span');
      textStyle(span, style);
      span.textContent = part;
      copy.append(span);
    }
  } else copy.textContent = value;
  element.append(copy);
}

function groupCardHeadings(card, children) {
  for (const heading of [...card.children]) {
    if (!heading.matches('h1, h2, :has(> h2)')) continue;
    const description = heading.nextElementSibling;
    if (!description?.matches('.text')) continue;
    const copy = children.find(child => child[0] === description.dataset.figmaId);
    if (copy?.[2] !== 'TEXT' || copy[4].f?.[7] !== 'rgba(83,89,99,1)' || copy[4].f[0] > 16) continue;

    const header = document.createElement('div');
    header.className = 'card-heading-copy';
    header.dataset.slot = 'card-header';
    description.dataset.slot = 'card-description';
    heading.before(header);
    header.append(heading, description);
  }
}

export function draw(root, env) {
  function render(node, parents = [], rootLayer = false) {
    const [id, name, type, , data, children] = node;
    const isText = type === 'TEXT';
    const choice = children && env.selectFor(node);
    const action = choice ? null : env.actionFor(node, parents);
    const href = action && env.linkFor?.(name, action);
    const isButton = action && type !== 'TEXT' && name.startsWith('Action / ');
    const tag = rootLayer ? 'main'
      : href || action?.[0] === 'URL' ? 'a'
      : isButton ? 'button'
      : isText ? textTag(node)
      : /^Footer$/.test(name) ? 'footer'
      : /^(Desktop web \/ Header|Mobile web \/ Header|Header portal PMB)$/.test(name) ? 'header'
      : 'div';
    const el = document.createElement(tag);
    el.className = rootLayer ? 'stage' : isText ? 'layer text' : 'layer';
    el.dataset.figmaId = id;
    el.dataset.layer = name;
    if (tag === 'button') el.type = 'button';
    if (href) el.dataset.slot = 'link';
    else applyComponentSlot(el, node, choice);
    if (parents[0]?.[1].startsWith('Action / ') && name.startsWith('Icon / ')) {
      el.dataset.icon = parents[0][5][0][0] === id ? 'inline-start' : 'inline-end';
    }
    boxStyle(el, node, parents[0]);
    const glyph = replacementGlyph(name, parents);
    if (glyph) {
      const color = flatten(node, layer => layer[4].st?.[0])[0]?.[4].st[0];
      const art = filledPmbIcon(glyph, color);
      art.classList.add('art');
      el.append(art);
    } else if (data.paths) el.append(vector(node));
    if (isText) {
      const role = isOverline(node, parents[0]) ? 'overline' : tag === 'h2' ? 'card' : undefined;
      if (role) el.dataset.slot = role === 'card' ? 'card-title' : role;
      textStyle(el, data.f, role);
      if (name.startsWith('dokumen.pdf') || data.t.includes('Foto_Nadia.jpg')) el.classList.add('file-label');
      const field = env.fieldFor(node, parents);
      if (field) {
        el.classList.add('field-value');
        el.append(env.input(field, data));
      } else textContent(el, data, env.copy(node, parents));
    }
    if (children && !glyph) {
      for (const item of children) {
        if (env.skip(item, node)) continue;
        el.append(render(item, [node, ...parents]));
      }
      if (el.dataset.slot === 'card' && data.l[1][0] === 'c') groupCardHeadings(el, children);
    }
    if (choice) env.select(choice, el);
    if (action) {
      el.dataset.action = id;
      const caption = env.actionLabel(node, parents);
      if (caption) el.setAttribute('aria-label', caption);
      if (action[0] === 'URL') {
        el.href = action[1];
        el.target = '_blank';
        el.rel = 'noopener noreferrer';
        el.classList.add('external-link');
      } else {
        if (href) el.href = href;
        else if (tag !== 'button') {
          el.tabIndex = 0;
          el.setAttribute('role', 'button');
        }
        env.actions.set(id, { action, name, label: caption });
      }
      if (/^Action \/ /.test(name)) {
        el.classList.add('action-feedback');
        if (data.bg?.includes('rgba(11,54,146,1)')) el.classList.add('primary-action');
      } else el.classList.add('surface-feedback');
    }
    if (/Brand \/ UII resmi HD/.test(name)) {
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', 'Universitas Islam Indonesia');
    }
    return el;
  }
  return render(root, [], true);
}
