import type { FormKind, FormTemplate, Question, QuestionType, Section } from './types';

export function createId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function createQuestion(type: QuestionType = 'short', title = ''): Question {
  const question: Question = { id: createId(), type, title, required: false };
  return withTypeDefaults(question, type);
}

/** Ensures the type-specific fields exist when a question changes type. */
export function withTypeDefaults(question: Question, type: QuestionType): Question {
  const q: Question = { ...question, type };
  if ((type === 'multiple' || type === 'checkboxes' || type === 'dropdown') && !q.options?.length) {
    q.options = ['Opción 1'];
  }
  if (type === 'linear') {
    q.scaleMin ??= 1;
    q.scaleMax ??= 5;
  }
  if (type === 'rating') q.ratingMax ??= 5;
  if ((type === 'grid-multiple' || type === 'grid-checkbox') && !q.rows?.length) {
    q.rows = ['Fila 1'];
    q.columns = q.columns?.length ? q.columns : ['Columna 1'];
  }
  if (type === 'info') q.required = false;
  return q;
}

export function createSection(title = 'Nueva sección', questions: Question[] = []): Section {
  return { id: createId(), title, questions };
}

export function createTemplate(kind: FormKind, name: string): FormTemplate {
  const now = Date.now();
  return {
    id: createId(),
    kind,
    name,
    heading: kind === 'consentimiento' ? 'Consentimiento informado' : 'Ficha técnica',
    design: 'pastel',
    includePersonalData: true,
    sections: [createSection('Sección 1', [createQuestion('short', 'Pregunta')])],
    signatures: ['Firma paciente', 'Firma profesional'],
    createdAt: now,
    updatedAt: now,
  };
}

/** Deep copy with new ids (used for "Duplicar"). */
export function duplicateTemplate(template: FormTemplate): FormTemplate {
  const now = Date.now();
  return {
    ...template,
    id: createId(),
    name: `${template.name} (copia)`,
    isDefault: false,
    sections: template.sections.map((s) => ({
      ...s,
      id: createId(),
      questions: s.questions.map((q) => ({ ...q, id: createId() })),
    })),
    createdAt: now,
    updatedAt: now,
  };
}
