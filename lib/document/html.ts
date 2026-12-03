import {
  DATE_PLACEHOLDER,
  OTHER_PREFIX,
  PERSONAL_FIELDS,
  applyBusinessName,
  applyGenderWords,
  applyMinorBlocks,
  isMinor,
  representativePlaceholders,
  type Answer,
  type FormTemplate,
  type PersonalData,
  type Question,
  type Signature,
  type SignatureSlot,
} from '@/lib/forms/types';

// Builds the printable HTML for a form (blank template or filled record).
// The same HTML is used for the in-app preview, the PDF (expo-print) and the image (html2canvas).

export type DocumentInput = {
  template: FormTemplate;
  /** Undefined = blank template (lines and empty boxes to fill by hand). */
  personal?: PersonalData;
  /** Legal representative, for minors. */
  representante?: PersonalData;
  answers?: Record<string, Answer>;
  /** Filled signature lines, keyed by line index. */
  signatures?: Record<string, SignatureSlot>;
  createdAt?: number;
  /** Business name, for {{Nombre del negocio}} (the current one, also in old documents). */
  negocio?: string;
  /** data: URI of the transparent logo. */
  logo: string;
  /** Local file URI → data: URI, for uploaded photos. */
  images?: Record<string, string>;
  /** Extra <script> appended to the page (used for image export). */
  script?: string;
};

export const PAGE_WIDTH = 794; // A4 at 96 dpi

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const norm = (s: string) => s.trim().toLowerCase();

/** dd/mm/yyyy in local time. */
export function formatTimestamp(ms: number) {
  const d = new Date(ms);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export function formatDate(value: string | undefined) {
  if (!value) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : value;
}

const INLINE_TYPES = new Set(['short', 'date', 'time', 'dropdown']);

/** Inline SVG of a drawn signature. */
function signatureSvg(sig: Signature) {
  const paths = sig.paths
    .map((d) => `<path d="${esc(d)}" fill="none" stroke="#1d1d1d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`)
    .join('');
  return `<svg class="sig-img" viewBox="${esc(sig.viewBox)}" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">${paths}</svg>`;
}

export function buildDocumentHtml(input: DocumentInput): string {
  const { template } = input;
  const filled = !!input.answers;
  const answers = input.answers ?? {};
  const pastel = template.design === 'pastel';

  const valueOf = (q: Question): string => {
    const a = answers[q.id];
    if (a == null) return '';
    if (q.type === 'date') return formatDate(String(a));
    if (typeof a === 'string') return a.startsWith(OTHER_PREFIX) ? a.slice(OTHER_PREFIX.length) : a;
    if (typeof a === 'number') return String(a);
    if (Array.isArray(a)) return a.map((v) => (v.startsWith(OTHER_PREFIX) ? v.slice(OTHER_PREFIX.length) : v)).join(', ');
    return '';
  };

  // Placeholders like {{Nombre completo}} in "info" texts, matched by field label or question title.
  const placeholders = new Map<string, string>();
  for (const f of PERSONAL_FIELDS) placeholders.set(norm(f.label), input.personal?.[f.key] ?? '');
  for (const s of template.sections) for (const q of s.questions) placeholders.set(norm(q.title), valueOf(q));
  // The document date is the day the form was filled.
  const documentDate = filled && input.createdAt ? formatTimestamp(input.createdAt) : '';
  placeholders.set(norm(DATE_PLACEHOLDER), documentDate);
  for (const [label, value] of representativePlaceholders(input.representante)) placeholders.set(norm(label), value);
  // Parts only for minors; a blank template keeps them, to fill by hand if needed.
  const minor = filled ? isMinor(input.personal) : undefined;

  const fillText = (text: string) => {
    const raw = applyBusinessName(
      applyGenderWords(
        applyMinorBlocks(text, minor),
        filled ? input.personal : undefined,
        filled ? input.representante : undefined
      ),
      input.negocio
    );
    let out = '';
    let last = 0;
    for (const m of raw.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)) {
      out += esc(raw.slice(last, m.index));
      const v = filled ? placeholders.get(norm(m[1])) : undefined;
      out += v ? `<span class="filled-inline">${esc(v)}</span>` : '<span class="blank"></span>';
      last = (m.index ?? 0) + m[0].length;
    }
    out += esc(raw.slice(last));
    return out
      .split(/\n{2,}/)
      .map((p) => `<p>${p.replace(/\n/g, '<br/>')}</p>`)
      .join('');
  };

  const line = (label: string, value: string, extraClass = '') =>
    `<div class="field ${extraClass}"><span class="label">${esc(label)}:</span><span class="line">${esc(value)}</span></div>`;

  const box = (checked: boolean, round = false) =>
    `<span class="box${round ? ' round' : ''}${checked ? ' checked' : ''}">${checked ? (round ? '●' : '✕') : ''}</span>`;

  const renderChoices = (q: Question) => {
    const a = answers[q.id];
    const selected = new Set<string>(Array.isArray(a) ? (a as string[]) : typeof a === 'string' ? [a] : []);
    const other = [...selected].find((v) => v.startsWith(OTHER_PREFIX));
    const options = q.options ?? [];
    const items = options.map(
      (o) => `<div class="choice">${box(selected.has(o), q.type === 'multiple')}<span>${esc(o)}</span></div>`
    );
    if (q.allowOther) {
      items.push(
        `<div class="choice other">${box(!!other, q.type === 'multiple')}<span>Otras:</span><span class="line">${esc(other ? other.slice(OTHER_PREFIX.length) : '')}</span></div>`
      );
    }
    // Few short options (e.g. Sí / No) go on one row; longer lists use 3 columns.
    if (options.length <= 3 && !q.allowOther && options.every((o) => o.length <= 20)) {
      return `<div class="choices-row">${items.join('')}</div>`;
    }
    return `<div class="choices">${items.join('')}</div>`;
  };

  const renderGrid = (q: Question) => {
    const a = (answers[q.id] ?? {}) as Record<string, string | string[]>;
    const cols = q.columns ?? [];
    const round = q.type === 'grid-multiple';
    const head = `<tr><th></th>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>`;
    const body = (q.rows ?? [])
      .map((r) => {
        const v = a[r];
        const sel = new Set(Array.isArray(v) ? v : v ? [v] : []);
        return `<tr><td class="row-label">${esc(r)}</td>${cols.map((c) => `<td class="cell">${box(sel.has(c), round)}</td>`).join('')}</tr>`;
      })
      .join('');
    return `<table class="grid">${head}${body}</table>`;
  };

  const renderScale = (q: Question) => {
    const min = q.scaleMin ?? 1;
    const max = q.scaleMax ?? 5;
    const v = answers[q.id];
    const nums = [];
    for (let i = min; i <= max; i++) {
      nums.push(`<div class="scale-item"><span>${i}</span>${box(v === i, true)}</div>`);
    }
    return `<div class="scale">${q.minLabel ? `<span class="scale-label">${esc(q.minLabel)}</span>` : ''}${nums.join('')}${q.maxLabel ? `<span class="scale-label">${esc(q.maxLabel)}</span>` : ''}</div>`;
  };

  const renderRating = (q: Question) => {
    const v = typeof answers[q.id] === 'number' ? (answers[q.id] as number) : 0;
    const stars = Array.from({ length: q.ratingMax ?? 5 }, (_, i) => `<span class="star${i < v ? ' on' : ''}">★</span>`);
    return `<div class="rating">${stars.join('')}</div>`;
  };

  const renderFiles = (q: Question) => {
    const uris = Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : [];
    if (!uris.length) return '<div class="photo-empty">Adjuntar fotos</div>';
    return `<div class="photos">${uris
      .map((u) => input.images?.[u])
      .filter(Boolean)
      .map((src) => `<img src="${src}"/>`)
      .join('')}</div>`;
  };

  const renderQuestion = (q: Question, sectionTitle: string) => {
    const showTitle = norm(q.title) !== norm(sectionTitle);
    const caption = showTitle ? `<div class="q-title">${esc(q.title)}</div>` : '';
    switch (q.type) {
      case 'info':
        return `<div class="info">${fillText(q.description ?? '')}</div>`;
      case 'paragraph': {
        const v = valueOf(q);
        return `<div class="block">${caption}<div class="paragraph">${v ? esc(v).replace(/\n/g, '<br/>') : ''}</div></div>`;
      }
      case 'multiple':
      case 'checkboxes':
        return `<div class="block">${caption}${renderChoices(q)}</div>`;
      case 'grid-multiple':
      case 'grid-checkbox':
        return `<div class="block">${caption}${renderGrid(q)}</div>`;
      case 'linear':
        return `<div class="block">${caption}${renderScale(q)}</div>`;
      case 'rating':
        return `<div class="block">${caption}${renderRating(q)}</div>`;
      case 'file':
        return `<div class="block">${caption}${renderFiles(q)}</div>`;
      default:
        return line(q.title, valueOf(q));
    }
  };

  const renderSection = (title: string, description: string | undefined, questions: Question[]) => {
    const parts: string[] = [];
    let inline: string[] = [];
    let longestLabel = 0;
    // Pastel labels are uppercase and letter-spaced, so they need more room.
    const [max3, max2] = pastel ? [12, 20] : [16, 26];
    const flush = () => {
      if (!inline.length) return;
      const n = inline.length;
      const cols = n >= 3 && longestLabel <= max3 ? 3 : n >= 2 && longestLabel <= max2 ? 2 : 1;
      parts.push(`<div class="fields cols-${cols}">${inline.join('')}</div>`);
      inline = [];
      longestLabel = 0;
    };
    for (const q of questions) {
      if (INLINE_TYPES.has(q.type)) {
        inline.push(renderQuestion(q, title));
        longestLabel = Math.max(longestLabel, q.title.length);
      } else {
        flush();
        parts.push(renderQuestion(q, title));
      }
    }
    flush();
    return `<section class="section"><h2>${esc(title)}</h2>${description ? `<div class="section-desc">${esc(description)}</div>` : ''}${parts.join('')}</section>`;
  };

  const personalSection = () => {
    if (!template.includePersonalData) return '';
    const p = input.personal;
    const f = (k: keyof PersonalData, cls = '') =>
      line(PERSONAL_FIELDS.find((x) => x.key === k)!.label, p?.[k] ?? '', cls);
    return `<section class="section personal"><h2>${pastel ? 'Datos generales' : 'Información del paciente'}</h2>
      <div class="fields cols-2">
        ${f('nombre', 'span-2')}
        ${f('edad')}${f('sexo')}
        ${f('direccion', 'span-2')}
        ${f('telefono')}${f('correo')}
        ${f('acudiente')}${f('telefonoAcudiente')}
      </div></section>`;
  };

  const signatures = template.signatures.length
    ? `<div class="signatures">${template.signatures
        .map((label, i) => {
          const slot = input.signatures?.[String(i)];
          const name = slot?.name ? `<div class="sig-name">${esc(slot.name)}</div>` : '';
          const detail = slot?.detail ? `<div class="sig-detail">${esc(slot.detail)}</div>` : '';
          return `<div class="signature"><div class="sig-line">${slot?.signature ? signatureSvg(slot.signature) : ''}</div><div class="sig-label">${esc(label)}</div>${name}${detail}</div>`;
        })
        .join('')}</div>`
    : '';

  const appointments =
    template.appointmentRows && template.appointmentRows > 0
      ? `<section class="appointments"><h1 class="appointments-title">Control de citas</h1>
        <div class="watermark-wrap"><img class="watermark" src="${input.logo}"/>
        <table class="citas"><tr><th>Fecha</th><th>Terapia</th><th>Firma paciente</th><th>Firma profesional</th></tr>
        ${Array.from({ length: template.appointmentRows }, () => '<tr><td></td><td></td><td></td><td></td></tr>').join('')}
        </table></div></section>`
      : '';

  const heading = template.heading?.trim();
  const sameHeading = heading && norm(heading) === norm(template.name);
  const titleBlock = pastel
    ? sameHeading
      ? `<h1 class="title-solo">${esc(template.name)}</h1>`
      : `${heading ? `<h1 class="title-hand">${esc(heading)}</h1>` : ''}<div class="subtitle">${esc(template.name)}</div>`
    : `<h1 class="title-heavy">${esc(heading || template.name)}</h1>${heading && !sameHeading ? `<div class="subtitle">${esc(template.name)}</div>` : ''}`;

  const header = pastel
    ? `<header class="pastel-top">
        <div class="blob pink"></div><div class="blob mauve"></div>
        <div class="flower"><i></i><i></i><i></i><i></i><i></i></div>
        <div class="arch a1"></div><div class="arch a2"></div>
        <img class="logo" src="${input.logo}"/>
      </header>`
    : `<header class="clasico-top"><img class="logo" src="${input.logo}"/></header>`;

  const footer = pastel
    ? '<footer class="pastel-bottom"><div class="mauve"></div><div class="pink"></div></footer>'
    : '<footer class="clasico-bottom"><div class="dark"></div><div class="gray"></div></footer>';

  const watermark = pastel && template.kind === 'consentimiento' ? `<img class="consent-watermark" src="${input.logo}"/>` : '';
  // Always printed: the date the form was filled (blank line on an empty template).
  const dateNote = `<div class="date-note">${line(DATE_PLACEHOLDER, documentDate)}</div>`;

  // Hidden sections/questions are still asked and usable as {{placeholders}}, but not printed on their own.
  const body = template.sections
    .filter((s) => !s.hideInDocument)
    .map((s) => ({ ...s, questions: s.questions.filter((q) => !q.hideInDocument) }))
    .filter((s) => s.questions.length)
    .map((s) => renderSection(s.title, s.description, s.questions))
    .join('');

  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"/>
<meta name="viewport" content="width=${PAGE_WIDTH}, minimum-scale=0.1, maximum-scale=5, user-scalable=yes"/>
<link rel="preconnect" href="https://fonts.googleapis.com"/>
<link href="https://fonts.googleapis.com/css2?family=Amatic+SC:wght@700&family=Archivo+Black&family=Montserrat:wght@400;500;600;700&display=swap" rel="stylesheet"/>
<style>${CSS}${pastel ? PASTEL_CSS : CLASICO_CSS}</style></head>
<body><div id="doc" class="doc ${pastel ? 'pastel' : 'clasico'}">
${header}
<main class="content">${watermark}${titleBlock}${dateNote}${personalSection()}${body}${signatures}</main>
${footer}
</div>
${appointments ? `<div class="doc ${pastel ? 'pastel' : 'clasico'} page-break"><main class="content">${appointments}</main>${footer}</div>` : ''}
${input.script ? `<script>${input.script}</script>` : ''}
</body></html>`;
}

const CSS = `
@page { size: A4; margin: 0; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
html, body { margin: 0; padding: 0; background: #fff; }
body { font-family: 'Montserrat', 'Helvetica Neue', Arial, sans-serif; color: var(--text); }
.doc { width: ${PAGE_WIDTH}px; margin: 0 auto; background: #fff; position: relative; overflow: hidden; }
.content { position: relative; padding: 8px 64px 40px; }
.page-break { break-before: page; page-break-before: always; }
.section { margin-top: 26px; break-inside: avoid; page-break-inside: avoid; }
.section h2 { margin: 0 0 12px; }
.section-desc { font-size: 12px; color: var(--muted); margin: -6px 0 10px; }
.fields { display: grid; column-gap: 28px; row-gap: 12px; }
.fields.cols-1 { grid-template-columns: 1fr; }
.fields.cols-2 { grid-template-columns: 1fr 1fr; }
.fields.cols-3 { grid-template-columns: 1fr 1fr 1fr; }
.span-2 { grid-column: span 2; }
.field { display: flex; align-items: flex-end; gap: 8px; min-height: 26px; }
.field .label { white-space: nowrap; color: var(--label); }
.field .line { flex: 1; min-width: 80px; border-bottom: 1px solid var(--line); min-height: 20px; padding: 0 4px 1px; font-size: 14px; color: var(--answer); }
.block { margin-top: 14px; }
.q-title { color: var(--label); margin-bottom: 8px; }
.choices { display: grid; grid-template-columns: repeat(3, 1fr); column-gap: 18px; row-gap: 10px; }
.choices-row { display: flex; flex-wrap: wrap; gap: 12px 48px; }
.choice { display: flex; align-items: center; gap: 9px; font-size: 13.5px; color: var(--text); }
.choice.other { grid-column: 1 / -1; }
.choice .line { flex: 1; border-bottom: 1px solid var(--line); min-height: 18px; color: var(--answer); }
.box { width: 18px; height: 18px; border: 1.5px solid var(--box); border-radius: 3px; display: inline-flex; align-items: center; justify-content: center; font-size: 13px; line-height: 1; color: var(--box); flex: none; }
.box.round { border-radius: 50%; font-size: 11px; }
.paragraph { border: 1.5px solid var(--box); border-radius: var(--radius); min-height: 96px; padding: 10px 12px; font-size: 14px; color: var(--answer); }
.grid { border-collapse: collapse; width: 100%; font-size: 13px; }
.grid th { font-weight: 600; color: var(--label); padding: 4px 8px; text-align: center; }
.grid td { padding: 5px 8px; border-top: 1px solid var(--soft); }
.grid .row-label { color: var(--text); }
.grid .cell { text-align: center; }
.scale { display: flex; align-items: flex-end; gap: 14px; flex-wrap: wrap; }
.scale-item { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 12px; }
.scale-label { font-size: 12px; color: var(--muted); padding-bottom: 2px; }
.rating .star { font-size: 24px; color: #ddd; margin-right: 4px; }
.rating .star.on { color: var(--accent); }
.photos { display: flex; flex-wrap: wrap; gap: 10px; }
.photos img { width: calc(50% - 5px); max-height: 300px; object-fit: cover; border-radius: 6px; }
.photo-empty { border: 1.5px dashed var(--box); border-radius: var(--radius); height: 120px; display: flex; align-items: center; justify-content: center; color: var(--muted); font-size: 13px; }
.info { font-size: 15px; line-height: 1.85; text-align: justify; color: var(--info); }
.info p { margin: 0 0 10px; }
.blank { display: inline-block; min-width: 170px; border-bottom: 1px solid var(--line); height: 1em; }
.filled-inline { border-bottom: 1px solid var(--line); padding: 0 4px; color: var(--answer); font-weight: 600; }
.signatures { display: flex; justify-content: space-between; gap: 60px; margin-top: 70px; break-inside: avoid; }
.signature { flex: 1; text-align: center; }
.sig-line { border-bottom: 1px solid var(--text); height: 80px; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 2px; }
.sig-img { width: 100%; height: 76px; }
.sig-name { margin-top: 4px; font-size: 13px; font-weight: 600; color: var(--answer); }
.sig-detail { font-size: 11px; color: var(--muted); }
.sig-label { margin-top: 8px; letter-spacing: 2px; text-transform: uppercase; font-size: 12px; color: var(--label); }
.date-note { display: flex; justify-content: flex-end; margin-top: 14px; }
.date-note .field { width: 230px; }
.appointments-title { text-align: center; }
.watermark-wrap { position: relative; margin-top: 24px; }
.watermark { position: absolute; left: 50%; top: 50%; width: 70%; transform: translate(-50%, -50%); opacity: 0.12; pointer-events: none; }
.citas { position: relative; width: 100%; border-collapse: collapse; font-size: 12px; }
.citas th { border: 1.5px solid #222; padding: 12px 6px; text-transform: uppercase; font-weight: 700; }
.citas td { border: 1.5px solid #222; height: 74px; }
.consent-watermark { position: absolute; left: 50%; top: 360px; width: 52%; transform: translateX(-50%); opacity: 0.13; pointer-events: none; }
`;

const PASTEL_CSS = `
.pastel { --text: #3f5f56; --label: #6b9a87; --line: #c2588f; --box: #c2588f; --answer: #2c2c2c; --muted: #8aa79b; --accent: #c2588f; --info: #4f7f72; --soft: #f1d7e3; --radius: 6px; }
.pastel-top { position: relative; height: 210px; overflow: hidden; }
.pastel-top .blob { position: absolute; }
.pastel-top .pink { left: -60px; top: -70px; width: 420px; height: 270px; background: #f8b4b4; border-radius: 0 0 58% 42% / 0 0 46% 64%; }
.pastel-top .mauve { right: -70px; top: -50px; width: 340px; height: 250px; background: #b3a3a3; border-radius: 30% 0 46% 60% / 30% 0 60% 55%; }
.pastel-top .flower { position: absolute; left: 300px; top: 18px; width: 150px; height: 150px; }
.pastel-top .flower i { position: absolute; width: 78px; height: 78px; border-radius: 50%; background: #dcd89e; }
.pastel-top .flower i:nth-child(1) { left: 36px; top: 0; }
.pastel-top .flower i:nth-child(2) { left: 72px; top: 30px; }
.pastel-top .flower i:nth-child(3) { left: 56px; top: 72px; }
.pastel-top .flower i:nth-child(4) { left: 10px; top: 72px; }
.pastel-top .flower i:nth-child(5) { left: 0; top: 30px; }
.pastel-top .arch { position: absolute; top: 132px; width: 64px; height: 30px; border: 9px solid #dcd89e; border-bottom: none; border-radius: 40px 40px 0 0; }
.pastel-top .a1 { left: 486px; } .pastel-top .a2 { left: 580px; }
.pastel-top .logo { position: absolute; left: 44px; top: 30px; width: 190px; }
.title-hand { font-family: 'Amatic SC', 'Comic Sans MS', cursive; font-weight: 700; color: #c2588f; font-size: 76px; letter-spacing: 3px; text-transform: uppercase; text-align: center; margin: 0; line-height: 1; }
.title-solo { font-family: 'Montserrat', sans-serif; font-weight: 700; color: #6b9a87; font-size: 34px; text-transform: uppercase; text-align: center; margin: 6px 0 10px; letter-spacing: 1px; }
.subtitle { text-align: center; font-weight: 700; font-size: 28px; color: #6b9a87; text-transform: uppercase; letter-spacing: 2px; margin-top: -4px; }
.pastel .section h2 { color: #c2588f; font-size: 24px; font-weight: 600; }
.pastel .field .label, .pastel .q-title, .pastel .grid th { text-transform: uppercase; letter-spacing: 2.5px; font-size: 12px; font-weight: 700; }
.pastel-bottom { display: flex; height: 64px; margin-top: 30px; }
.pastel-bottom .mauve { flex: 1; background: #b3a3a3; border-top-right-radius: 40px; }
.pastel-bottom .pink { flex: 1; background: #f8b4b4; border-top-left-radius: 30px; margin-left: -20px; }
.pastel .appointments-title { font-family: 'Amatic SC', cursive; color: #c2588f; font-size: 60px; margin: 40px 0 0; }
`;

const CLASICO_CSS = `
.clasico { --text: #1d1d1d; --label: #1d1d1d; --line: #222; --box: #222; --answer: #1d1d1d; --muted: #777; --accent: #4f7a1f; --info: #1d1d1d; --soft: #e5e5e5; --radius: 2px; }
.clasico-top { background: linear-gradient(180deg, #e9e9e9, #f7f7f7 60%, #fff); padding: 26px 0 10px; text-align: center; }
.clasico-top .logo { width: 300px; }
.title-heavy { font-family: 'Archivo Black', 'Arial Black', sans-serif; font-size: 30px; letter-spacing: 2px; text-transform: uppercase; text-align: center; margin: 14px 0 4px; color: #111; }
.clasico .subtitle { text-align: center; font-size: 16px; letter-spacing: 3px; text-transform: uppercase; color: #4f7a1f; font-weight: 700; }
.clasico .section h2 { font-family: 'Archivo Black', 'Arial Black', sans-serif; font-size: 22px; letter-spacing: 0.5px; color: #111; }
.clasico .field .label, .clasico .q-title { font-size: 13px; font-weight: 600; }
.clasico .section { margin-top: 30px; }
.clasico-bottom { display: flex; height: 44px; margin-top: 30px; }
.clasico-bottom .dark { width: 34%; background: #1d1d1d; }
.clasico-bottom .gray { flex: 1; background: linear-gradient(90deg, #d5d5d5, #f3f3f3); }
.clasico .appointments-title { font-family: 'Archivo Black', 'Arial Black', sans-serif; font-size: 34px; margin: 50px 0 0; }
`;
