import type { FormTemplate, Question } from './types';

// Default templates, transcribed from the studio's paper forms.
// Fixed ids so they are only seeded once. The ID number ("cédula") was removed on purpose.

const T0 = Date.UTC(2026, 0, 1);

const q = (id: string, type: Question['type'], title: string, extra: Partial<Question> = {}): Question => ({
  id,
  type,
  title,
  required: false,
  ...extra,
});

const SI_NO = ['Sí', 'No'];

/** First paragraph of the consent before the legal-representative change (used to update saved copies). */
export const OLD_CONSENT_OPENING =
  'Yo, {{Nombre completo}}, obrando en nombre propio, o con autorización de mi representante legal {{Acudiente}}, por medio de la presente manifiesto de manera clara, consistente, libre y espontánea que autorizo a {{Profesional autorizado(a)}} para realizar el procedimiento de {{Procedimiento a realizar}}.';

/** Opening used before the minor's T.I. was added (used to update saved copies). */
export const PREV_CONSENT_OPENING =
  'Yo, {{Nombre completo}}, obrando en nombre propio{{#menor}}, o con autorización de mi representante legal {{Representante legal}}, identificado(a) con C.C. {{Cédula representante}} de {{Expedición representante}}{{/menor}}, por medio de la presente manifiesto de manera clara, consistente, libre y espontánea que autorizo a {{Profesional autorizado(a)}} para realizar el procedimiento de {{Procedimiento a realizar}}.';

/** Opening with the minor's T.I., before "identificado(a)" followed the person's sex. */
export const TI_CONSENT_OPENING =
  'Yo, {{Nombre completo}}{{#menor}}, identificado(a) con T.I. {{Cédula}}{{/menor}}, obrando en nombre propio{{#menor}}, o con autorización de mi representante legal {{Representante legal}}, identificado(a) con C.C. {{Cédula representante}} de {{Expedición representante}}{{/menor}}, por medio de la presente manifiesto de manera clara, consistente, libre y espontánea que autorizo a {{Profesional autorizado(a)}} para realizar el procedimiento de {{Procedimiento a realizar}}.';

/**
 * The minor's T.I. ({{Cédula}} holds the client's ID number, a T.I. for minors) and the
 * "o con autorización de mi representante legal…" part only appear when the client is a minor.
 * {{Identificado}} becomes "identificado" or "identificada" by sex (see applyGenderWords).
 */
export const CONSENT_OPENING =
  'Yo, {{Nombre completo}}{{#menor}}, {{Identificado}} con T.I. {{Cédula}}{{/menor}}, obrando en nombre propio{{#menor}}, o con autorización de mi representante legal {{Representante legal}}, {{Identificado representante}} con C.C. {{Cédula representante}} de {{Expedición representante}}{{/menor}}, por medio de la presente manifiesto de manera clara, consistente, libre y espontánea que autorizo a {{Profesional autorizado(a)}} para realizar el procedimiento de {{Procedimiento a realizar}}.';

const consentimiento: FormTemplate = {
  id: 'default-consentimiento',
  kind: 'consentimiento',
  name: 'Consentimiento informado',
  heading: 'Consentimiento informado',
  design: 'pastel',
  includePersonalData: true,
  isDefault: true,
  signatures: ['Firma paciente', 'Firma profesional'],
  createdAt: T0,
  updatedAt: T0,
  sections: [
    {
      id: 'ci-datos',
      title: 'Datos del procedimiento',
      // Only used inside the consent text ({{Profesional autorizado(a)}}, {{Procedimiento a realizar}}).
      hideInDocument: true,
      questions: [
        q('ci-profesional', 'short', 'Profesional autorizado(a)', { required: true }),
        q('ci-procedimiento', 'short', 'Procedimiento a realizar', { required: true }),
      ],
    },
    {
      id: 'ci-declaracion',
      title: 'Declaración',
      questions: [
        q('ci-texto', 'info', 'Consentimiento', {
          description: [
            CONSENT_OPENING,
            'Manifiesto que me han sido explicados los tratamientos, procedimientos y materiales que se utilizarán en el servicio, igualmente la durabilidad, riesgos y cuidados posteriores que debo realizar.',
            'También reconozco, acepto y declaro expresamente la exoneración a {{Nombre del negocio}} y a la profesional que me atiende de cualquier molestia o complicación que se me presente días posteriores al servicio.',
            'Doy consentimiento para que se tomen fotos del antes y después de mi procedimiento y sean publicadas en sus portafolios de servicios físicos y virtuales (redes sociales).',
            'En todo caso declaro que la información suministrada por mí para efectos de la historia es verdadera, y entiendo y acepto la responsabilidad civil y penal que me asiste por la omisión o manifestación errada sobre mi estado real de salud.',
            'Para constancia de lo anterior se firma el {{Fecha}}.',
          ].join('\n\n'),
        }),
      ],
    },
  ],
};

const corporal: FormTemplate = {
  id: 'default-corporal',
  kind: 'procedimiento',
  name: 'Historial estético corporal',
  heading: 'Historial estético corporal',
  design: 'clasico',
  includePersonalData: true,
  isDefault: true,
  signatures: [],
  appointmentRows: 10,
  createdAt: T0,
  updatedAt: T0,
  sections: [
    {
      id: 'hc-info',
      title: 'Información adicional',
      questions: [q('hc-hijos', 'short', 'No. hijos'), q('hc-profesion', 'short', 'Profesión')],
    },
    {
      id: 'hc-antecedentes',
      title: 'Antecedentes y alteraciones',
      questions: [
        q('hc-antecedentes-q', 'checkboxes', 'Antecedentes y alteraciones', {
          options: ['Diabetes', 'Tiroides', 'Marcapasos', 'Embarazo', 'VIH', 'Cáncer'],
          allowOther: true,
        }),
      ],
    },
    {
      id: 'hc-cuerpo',
      title: 'Tipos de cuerpo',
      questions: [
        q('hc-cuerpo-q', 'multiple', 'Tipos de cuerpo', {
          options: ['Endomorfo', 'Ectomorfo', 'Mesomorfo', 'Manzana', 'Cuadrado', 'Triángulo invertido', 'Pera', 'Reloj de arena'],
        }),
      ],
    },
    {
      id: 'hc-medidas',
      title: 'Medidas',
      description: 'En centímetros',
      questions: [
        q('hc-brazo-der', 'short', 'Brazo derecho'),
        q('hc-brazo-izq', 'short', 'Brazo izquierdo'),
        q('hc-abdomen-alto', 'short', 'Abdomen alto'),
        q('hc-abdomen-bajo', 'short', 'Abdomen bajo'),
        q('hc-cintura', 'short', 'Cintura'),
        q('hc-cadera', 'short', 'Cadera'),
        q('hc-gluteos', 'short', 'Glúteos'),
        q('hc-senos', 'short', 'Senos'),
        q('hc-pierna-der', 'short', 'Pierna derecha'),
        q('hc-pierna-izq', 'short', 'Pierna izquierda'),
      ],
    },
    {
      id: 'hc-recomendaciones',
      title: 'Recomendaciones',
      questions: [
        q('hc-recomendaciones-q', 'paragraph', 'Recomendaciones'),
        q('hc-flacidez', 'short', 'Tipo de flacidez'),
        q('hc-celulitis', 'short', 'Tipo de celulitis'),
        q('hc-sedentarismo', 'short', 'Sedentarismo'),
        q('hc-deporte', 'short', 'Deporte'),
        q('hc-agua', 'short', 'Agua al día'),
        q('hc-sueno', 'short', 'Horas de sueño'),
      ],
    },
  ],
};

const cejas: FormTemplate = {
  id: 'default-cejas',
  kind: 'procedimiento',
  name: 'Cejas perfectas',
  heading: 'Ficha técnica',
  design: 'pastel',
  includePersonalData: true,
  isDefault: true,
  signatures: [],
  createdAt: T0,
  updatedAt: T0,
  sections: [
    {
      id: 'ce-salud',
      title: 'Información de salud',
      questions: [
        q('ce-condiciones', 'checkboxes', 'Condiciones', {
          options: ['Alergias', 'Diabetes', 'Operaciones oculares recientes', 'Dermatitis', 'Foliculitis', 'Alopecia', 'Soriasis', 'Hipertiroidismo'],
        }),
        q('ce-condiciones-detalle', 'short', 'Detalle de condiciones'),
        q('ce-embarazo', 'multiple', 'Embarazo', { options: SI_NO }),
        q('ce-medicamento', 'short', 'Toma medicamento'),
      ],
    },
    {
      id: 'ce-servicio',
      title: 'Datos del servicio',
      questions: [
        q('ce-servicios', 'checkboxes', 'Servicios', {
          options: ['Pigmentación en henna', 'Pigmentación en tinte', 'Laminado de cejas', 'Depilación', 'Perfilación', 'Cera'],
        }),
        q('ce-laminado-antes', 'multiple', '¿Se ha realizado antes laminado de cejas?', { options: SI_NO }),
        q('ce-hora-inicio', 'time', 'Hora de inicio'),
        q('ce-hora-fin', 'time', 'Hora de finalización'),
        q('ce-marca', 'short', 'Marca'),
        q('ce-paso1', 'short', 'Paso #1 (tiempo)'),
        q('ce-paso2', 'short', 'Paso #2 (tiempo)'),
        q('ce-paso3', 'short', 'Paso #3 (tiempo)'),
        q('ce-observaciones', 'paragraph', 'Observaciones'),
      ],
    },
  ],
};

const labial: FormTemplate = {
  id: 'default-labial',
  kind: 'procedimiento',
  name: 'Spa labial',
  heading: 'Ficha técnica',
  design: 'pastel',
  includePersonalData: true,
  isDefault: true,
  signatures: ['Firma cliente', 'Firma profesional'],
  createdAt: T0,
  updatedAt: T0,
  sections: [
    {
      id: 'la-salud',
      title: 'Información de salud',
      questions: [
        q('la-alergias', 'short', 'Alergias'),
        q('la-enfermedades', 'short', 'Enfermedades'),
        q('la-sino', 'grid-multiple', 'Antecedentes', {
          rows: ['Perfilamiento de labios', 'Micropigmentación labial', 'Embarazo', 'Queilitis'],
          columns: SI_NO,
        }),
        q('la-medicamentos', 'short', 'Toma medicamentos'),
        q('la-otros', 'short', 'Otros'),
      ],
    },
    {
      id: 'la-servicio',
      title: 'Datos del servicio',
      questions: [
        q('la-tipo', 'checkboxes', 'Tipo de labios', {
          options: ['Llenos', 'Pequeños', 'Redondos', 'Gruesos', 'Corazón', 'Anchos'],
        }),
        q('la-servicios', 'checkboxes', 'Servicios', { options: ['Hidratación', 'Henna labial'] }),
        q('la-observaciones', 'paragraph', 'Observaciones'),
      ],
    },
    {
      id: 'la-consentimiento',
      title: 'Consentimiento informado',
      questions: [
        q('la-consentimiento-texto', 'info', 'Consentimiento', {
          description:
            'Confirmo que la información expresada es correcta y veraz. Entiendo que he sido informado(a) del procedimiento, los materiales que se utilizarán en el servicio, igualmente de los riesgos, durabilidad y cuidados posteriores que debo realizar. Doy mi consentimiento para que se me realice el tratamiento y se tomen fotos del antes y después bajo mi completa responsabilidad.',
        }),
      ],
    },
  ],
};

export const DEFAULT_TEMPLATES: FormTemplate[] = [consentimiento, corporal, cejas, labial];
