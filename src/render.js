import { sitePath } from './site-path.js';

const svgNS = 'http://www.w3.org/2000/svg';
const weights = { Regular: 400, Medium: 500, Semibold: 600, Bold: 700, Heavy: 800, Black: 900 };
const px = n => n + 'px';
const align = { s: 'flex-start', c: 'center', e: 'flex-end', b: 'space-between' };
const textRoles = [
  /^(penerimaan mahasiswa baru|informatika|masuk ke akun pendaftar|buat akun pendaftar|niu berhasil dibuat)$/i,
  /^(ringkasan pendaftaran|lengkapi formulir pendaftaran|formulir berhasil dibuat|unggah dokumen persyaratan|tinjau dokumen( pengganti)?|hasil seleksi|revisi dokumen)$/i
];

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
    element.style.padding = [top, right, bottom, left].map(side => px(side + border)).join(' ');
    if (primary !== 'b') element.style.gap = px(Math.max(gap, 0));
    if (wrap === 'w') {
      element.style.flexWrap = 'wrap';
      element.style.rowGap = px(lineGap);
    }
  }
  if (data.clip && !layout && parent) element.style.overflow = 'hidden';
}

function boxStyle(element, node, parent) {
  const data = node[4];
  layoutBox(element, node, parent);
  if (data.o != null) element.style.opacity = data.o;
  if (data.rot) {
    element.style.transformOrigin = 'top left';
    element.style.transform = 'rotate(' + -data.rot + 'deg)';
  }
  if (data.rad) {
    element.style.borderRadius = Array.isArray(data.rad)
      ? data.rad.map(px).join(' ')
      : typeof data.rad === 'string' ? data.rad : px(data.rad);
  }
  if (data.bg?.length && !data.paths) {
    const color = data.bg.find(paint => paint.startsWith('rgba'));
    if (color) element.style.backgroundColor = color;
    const layers = data.bg.filter(paint => !paint.startsWith('rgba')).reverse();
    const backgrounds = layers.map(paint => {
      if (!paint.startsWith('img:')) return paint;
      const [, hash, mode] = paint.split(':');
      const size = mode === 'FIT' ? 'contain' : mode === 'FILL' ? 'cover' : '100% 100%';
      return 'url("' + sitePath('/assets/' + hash + '.png') + '") center / ' + size + ' no-repeat';
    });
    if (backgrounds.length) {
      element.style.background = backgrounds.join(', ');
      if (color) element.style.backgroundColor = color;
    }
  }
  const shadows = (data.shadow || []).map(([inside, lx, ly, blur, spread, color]) =>
    [inside ? 'inset' : '', px(lx), px(ly), px(blur), px(spread), color].filter(Boolean).join(' ')
  );
  if (data.stroke) {
    const [color, width, align] = data.stroke;
    if (align === 'OUTSIDE') shadows.push('0 0 0 ' + px(width) + ' ' + color);
    else if (align === 'CENTER') {
      shadows.push('0 0 0 ' + px(width / 2) + ' ' + color);
      shadows.push('inset 0 0 0 ' + px(width / 2) + ' ' + color);
    } else shadows.push('inset 0 0 0 ' + px(width) + ' ' + color);
  }
  if (shadows.length) element.style.boxShadow = shadows.join(', ');
}

function textStyle(element, style) {
  if (!style) return;
  const [size, weight, line, align, vertical, tracking, decoration, color] = style;
  element.style.fontSize = px(size);
  element.style.fontWeight = weights[weight] ?? 400;
  element.style.lineHeight = line ? px(line) : 'normal';
  element.style.letterSpacing = px(tracking);
  if (align) element.style.textAlign = align.toLowerCase();
  if (vertical) element.style.alignItems = { TOP: 'flex-start', CENTER: 'center', BOTTOM: 'flex-end' }[vertical] ?? 'flex-start';
  if (decoration === 'UNDERLINE') element.style.textDecoration = 'underline';
  if (decoration === 'STRIKETHROUGH') element.style.textDecoration = 'line-through';
  if (color) element.style.color = color;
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
  if (size >= 18 && (size >= 20 || textRoles.some(pattern => pattern.test(data.t)))) return 'h2';
  return 'div';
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

export function draw(root, env) {
  function render(node, parents = [], rootLayer = false) {
    const [id, name, type, , data, children] = node;
    const isText = type === 'TEXT';
    const choice = children && env.selectFor(node);
    const action = choice ? null : env.actionFor(node, parents);
    const tag = rootLayer ? 'main'
      : action?.[0] === 'URL' ? 'a'
      : isText ? textTag(node)
      : /^Footer$/.test(name) ? 'footer'
      : /^(Desktop web \/ Header|Mobile web \/ Header|Header portal PMB)$/.test(name) ? 'header'
      : 'div';
    const el = document.createElement(tag);
    el.className = rootLayer ? 'stage' : isText ? 'layer text' : 'layer';
    el.dataset.figmaId = id;
    el.dataset.layer = name;
    boxStyle(el, node, parents[0]);
    if (data.paths) el.append(vector(node));
    if (isText) {
      textStyle(el, data.f);
      if (name.startsWith('dokumen.pdf') || data.t.includes('Foto_Nadia.jpg')) el.classList.add('file-label');
      const field = env.fieldFor(node, parents);
      if (field) {
        el.classList.add('field-value');
        el.append(env.input(field, data));
      } else textContent(el, data, env.copy(node, parents));
    }
    if (children) {
      for (const item of children) {
        if (env.skip(item, node)) continue;
        el.append(render(item, [node, ...parents]));
      }
    }
    if (choice) env.select(choice, el);
    if (action) {
      el.dataset.action = id;
      const caption = env.actionLabel(node, parents);
      if (caption) el.setAttribute('aria-label', caption);
      if (tag === 'a') {
        el.href = action[1];
        el.target = '_blank';
        el.rel = 'noopener noreferrer';
        el.classList.add('external-link');
      } else {
        el.tabIndex = 0;
        el.setAttribute('role', 'button');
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
