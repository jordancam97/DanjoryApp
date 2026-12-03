/** Which tab a form template belongs to. */
export type FormKind = 'consentimiento' | 'procedimiento';

/** Visual style used when exporting the document (based on the original PDFs). */
export type FormDesign = 'pastel' | 'clasico';

/** Question types, modelled after Google Forms. */
export type QuestionType =
  | 'short' // Respuesta corta
  | 'paragraph' // Párrafo
  | 'multiple' // Varias opciones
  | 'checkboxes' // Casillas
  | 'dropdown' // Desplegable
  | 'file' // Subir archivos (fotos)
  | 'linear' // Escala lineal
  | 'rating' // Calificación
  | 'grid-multiple' // Cuadrícula de varias opciones
  | 'grid-checkbox' // Cuadrícula de casillas
  | 'date' // Fecha
  | 'time' // Hora
  | 'info'; // Texto informativo (no answer, e.g. legal consent text)

export type Question = {
  id: string;
  type: QuestionType;
  title: string;
  description?: string;
  required: boolean;
  /** multiple / checkboxes / dropdown */
  options?: string[];
  /** multiple / checkboxes: adds an "Otro" option with free text */
  allowOther?: boolean;
  /** linear */
  scaleMin?: 0 | 1;
  scaleMax?: number;
  minLabel?: string;
  maxLabel?: string;
  /** rating */
  ratingMax?: number;
  /** grid-multiple / grid-checkbox */
  rows?: string[];
  columns?: string[];
  /** Asked when filling, but not printed in the document (its answer can still go in a text as {{título}}). */
  hideInDocument?: boolean;
};

export type Section = {
  id: string;
  title: string;
  description?: string;
  questions: Question[];
  /** Asked when filling, but the whole section is left out of the document (answers can go in texts as {{título}}). */
  hideInDocument?: boolean;
};

export type FormTemplate = {
  id: string;
  kind: FormKind;
  name: string;
  /** Small title shown above/below the name in the document, e.g. "FICHA TÉCNICA". */
  heading?: string;
  description?: string;
  design: FormDesign;
  /** Adds the standard personal data block (without ID number). */
  includePersonalData: boolean;
  sections: Section[];
  /** Signature lines printed at the end, e.g. ["Firma paciente", "Firma profesional"]. */
  signatures: string[];
  /** If > 0, prints an empty "Control de citas" table with this many rows. */
  appointmentRows?: number;
  isDefault?: boolean;
  createdAt: number;
  updatedAt: number;
};

/**
 * Standard personal data (no "cédula", on purpose). Entered once per client;
 * the date of each document is the day it was filled (FormRecord.createdAt).
 */
export type PersonalData = {
  nombre: string;
  edad: string;
  sexo: string;
  direccion: string;
  telefono: string;
  correo: string;
  acudiente: string;
  telefonoAcudiente: string;
  /** ID number. Not printed in the personal data block; used when the client is a legal representative. */
  cedula: string;
  /** Where the ID was issued, e.g. "Medellín". */
  expedicion: string;
};

export type PersonalField = { key: keyof PersonalData; label: string; keyboard?: 'phone-pad' | 'email-address' | 'number-pad' };

export const PERSONAL_FIELDS: PersonalField[] = [
  { key: 'nombre', label: 'Nombre completo' },
  { key: 'edad', label: 'Edad', keyboard: 'number-pad' },
  { key: 'sexo', label: 'Sexo' },
  { key: 'direccion', label: 'Dirección' },
  { key: 'telefono', label: 'Teléfono', keyboard: 'phone-pad' },
  { key: 'correo', label: 'Correo', keyboard: 'email-address' },
  { key: 'acudiente', label: 'Acudiente' },
  { key: 'telefonoAcudiente', label: 'Teléfono acudiente', keyboard: 'phone-pad' },
  { key: 'cedula', label: 'Cédula', keyboard: 'number-pad' },
  { key: 'expedicion', label: 'Lugar de expedición' },
];

/** Under 18, by the "Edad" field. Unknown age = not a minor. */
export function isMinor(p: Partial<PersonalData> | undefined) {
  const age = parseInt(p?.edad ?? '', 10);
  return Number.isFinite(age) && age < 18;
}

/** Minors have a "tarjeta de identidad" (T.I.) instead of a "cédula" (C.C.). */
export function idDocumentLabel(p: Partial<PersonalData> | undefined) {
  return isMinor(p) ? 'Tarjeta de identidad' : 'Cédula';
}

/**
 * Texts can hold parts only shown for minors: {{#menor}} ... {{/menor}}.
 * `minor` undefined (blank template to fill by hand) keeps them.
 */
export function applyMinorBlocks(text: string, minor: boolean | undefined) {
  return text.replace(/\{\{\s*#menor\s*\}\}([\s\S]*?)\{\{\s*\/menor\s*\}\}/gi, (_, inner: string) =>
    minor === false ? '' : inner
  );
}

/** "identificado" or "identificada" by the person's sex. Unknown person (blank template) keeps "identificado(a)". */
export function identifiedWord(p: Partial<PersonalData> | undefined) {
  if (!p) return 'identificado(a)';
  return isFemale(p) ? 'identificada' : 'identificado';
}

const isFemale = (p: Partial<PersonalData>) => /^\s*f/i.test(p.sexo ?? '');

/**
 * Words written for both sexes, like "informado(a)", "informado/a" or "todos(as)", by the person's sex.
 * Keeps the letter case ("INFORMADO(A)" → "INFORMADA").
 */
function genderInflect(text: string, female: boolean) {
  return text
    .replace(/(\p{L}*)(o)(s?)(?:\((a)(s?)\)|\/(a)(s?))/giu, (_, stem: string, o: string, s: string, a1?: string, _s1?: string, a2?: string) => {
      const a = a1 ?? a2 ?? 'a';
      return stem + (female ? a : o) + s;
    });
}

/**
 * Gendered words in texts, replaced as plain text (not as a filled-in value):
 * - {{Identificado}} (the client) and {{Identificado representante}}.
 * - Any "o(a)" word (e.g. "informado(a)") by the client's sex. {{...}} placeholders are left as they are.
 * Unknown person (blank template) keeps the "(a)" forms.
 */
export function applyGenderWords(
  text: string,
  personal: Partial<PersonalData> | undefined,
  representante: Partial<PersonalData> | undefined
) {
  const out = text
    .replace(/\{\{\s*identificado\s+representante\s*\}\}/gi, () => identifiedWord(representante))
    .replace(/\{\{\s*identificado\s*\}\}/gi, () => identifiedWord(personal));
  if (!personal) return out;
  const female = isFemale(personal);
  // Odd parts are {{placeholders}}: question titles like "Profesional autorizado(a)" must stay as written.
  return out
    .split(/(\{\{[^}]*\}\})/)
    .map((part, i) => (i % 2 ? part : genderInflect(part, female)))
    .join('');
}

/** The business name in texts: {{Nombre del negocio}}. Set in Registros → Negocio. */
export const BUSINESS_PLACEHOLDER = 'Nombre del negocio';

/**
 * Puts the business name in a text, as plain text (also in blank templates).
 * Without a name the placeholder is kept, so it prints as a blank line.
 */
export function applyBusinessName(text: string, name: string | undefined) {
  const value = name?.trim();
  return value ? text.replace(/\{\{\s*nombre\s+del\s+negocio\s*\}\}/gi, () => value) : text;
}

/** Placeholders for the legal representative, e.g. {{Representante legal}}. */
export function representativePlaceholders(rep: Partial<PersonalData> | undefined): [string, string][] {
  return [
    ['Representante legal', rep?.nombre ?? ''],
    ['Cédula representante', rep?.cedula ?? ''],
    ['Expedición representante', rep?.expedicion ?? ''],
  ];
}

/** Whether a template's texts mention the legal representative. */
export function usesRepresentative(template: { sections: { questions: { description?: string }[] }[] }) {
  return template.sections.some((s) =>
    s.questions.some((q) => /\{\{\s*(#menor|representante legal|c[eé]dula representante)/i.test(q.description ?? ''))
  );
}

/**
 * Answer value per question type:
 * - short / paragraph / dropdown / date / time: string
 * - multiple: string (an option or "other:<text>")
 * - checkboxes: string[] (options, "other:<text>" allowed)
 * - linear / rating: number
 * - grid-multiple: Record<row, column>
 * - grid-checkbox: Record<row, column[]>
 * - file: string[] (local file URIs)
 */
export type Answer = string | string[] | number | Record<string, string | string[]>;

export type Client = PersonalData & {
  id: string;
  createdAt: number;
  updatedAt: number;
};

export const EMPTY_PERSONAL: PersonalData = {
  nombre: '',
  edad: '',
  sexo: '',
  direccion: '',
  telefono: '',
  correo: '',
  acudiente: '',
  telefonoAcudiente: '',
  cedula: '',
  expedicion: '',
};

/** A signature drawn on screen: SVG path data, cropped to the drawn area (`viewBox`). */
export type Signature = {
  viewBox: string;
  paths: string[];
};

export type ProfessionalData = {
  nombre: string;
  profesion: string;
  registro: string;
  telefono: string;
  correo: string;
};

export type ProfessionalField = { key: keyof ProfessionalData; label: string; keyboard?: 'phone-pad' | 'email-address' };

export const PROFESSIONAL_FIELDS: ProfessionalField[] = [
  { key: 'nombre', label: 'Nombre completo' },
  { key: 'profesion', label: 'Profesión o cargo' },
  { key: 'registro', label: 'Registro profesional' },
  { key: 'telefono', label: 'Teléfono', keyboard: 'phone-pad' },
  { key: 'correo', label: 'Correo', keyboard: 'email-address' },
];

export const EMPTY_PROFESSIONAL: ProfessionalData = { nombre: '', profesion: '', registro: '', telefono: '', correo: '' };

export type Professional = ProfessionalData & {
  id: string;
  /** Saved signature, used automatically when this professional signs a document. */
  firma?: Signature;
  createdAt: number;
  updatedAt: number;
};

/** Who signs a signature line of the template. Lines mentioning "profesional" are for professionals. */
export type SignerRole = 'cliente' | 'profesional';

/** Short-answer questions about the professional (e.g. "Profesional autorizado(a)") are picked from Registros. */
export const isProfessionalQuestion = (q: Question) => q.type === 'short' && /profesional/i.test(q.title);

export const signerRole = (label: string): SignerRole => (/profesional/i.test(label) ? 'profesional' : 'cliente');

/** A filled signature line. Name and signature are copies, so deleting a professional keeps old documents. */
export type SignatureSlot = {
  professionalId?: string;
  /** Printed under the line, e.g. the client's or professional's name. */
  name?: string;
  /** Printed under the name, e.g. profession and registration number. */
  detail?: string;
  signature?: Signature;
};

/** Label used for the document date in texts, e.g. {{Fecha}}. */
export const DATE_PLACEHOLDER = 'Fecha';

export type FormRecord = {
  id: string;
  templateId: string;
  clientId?: string;
  /** Copy of the template at the time it was filled, so later edits don't break old records. */
  template: FormTemplate;
  /** Copy of the client's data at the time it was filled. */
  personal?: PersonalData;
  /** Legal representative (when the client is a minor): client id and a copy of their data. */
  representanteId?: string;
  representante?: PersonalData;
  answers: Record<string, Answer>;
  /** Filled signature lines, keyed by the index of the line in `template.signatures`. */
  signatures?: Record<string, SignatureSlot>;
  /** Date the form was filled; printed on the document. */
  createdAt: number;
};

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  short: 'Respuesta corta',
  paragraph: 'Párrafo',
  multiple: 'Varias opciones',
  checkboxes: 'Casillas',
  dropdown: 'Desplegable',
  file: 'Subir archivos',
  linear: 'Escala lineal',
  rating: 'Calificación',
  'grid-multiple': 'Cuadrícula de varias opciones',
  'grid-checkbox': 'Cuadrícula de casillas',
  date: 'Fecha',
  time: 'Hora',
  info: 'Texto informativo',
};

export const OTHER_PREFIX = 'other:';
