import * as React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { CONSENT_OPENING, DEFAULT_TEMPLATES, OLD_CONSENT_OPENING, PREV_CONSENT_OPENING, TI_CONSENT_OPENING } from './defaults';
import { createId } from './factory';
import {
  BUSINESS_PLACEHOLDER,
  EMPTY_PERSONAL,
  type Client,
  type FormKind,
  type FormRecord,
  type FormTemplate,
  type PersonalData,
  type Professional,
} from './types';

// Local storage for now (on the device). This is the only place that knows where
// data lives, so it can later be swapped for Supabase/Firebase.

type FormsState = {
  templates: FormTemplate[];
  records: FormRecord[];
  clients: Client[];
  professionals: Professional[];
  /** Business name, printed wherever a text says {{Nombre del negocio}}. */
  negocio: string;
  setNegocio: (name: string) => void;
  saveTemplate: (template: FormTemplate) => void;
  deleteTemplate: (id: string) => void;
  restoreDefaults: () => void;
  saveRecord: (record: FormRecord) => void;
  deleteRecord: (id: string) => void;
  saveClient: (client: Client) => void;
  deleteClient: (id: string) => void;
  saveProfessional: (professional: Professional) => void;
  deleteProfessional: (id: string) => void;
};

const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list];

/** Keeps only the personal fields (drops the old "fecha" and anything unknown). */
export function pickPersonal(data: Partial<PersonalData> | undefined): PersonalData {
  const out = { ...EMPTY_PERSONAL };
  for (const key of Object.keys(EMPTY_PERSONAL) as (keyof PersonalData)[]) out[key] = data?.[key] ?? '';
  return out;
}

function updateConsentOpening(t: FormTemplate): FormTemplate {
  if (t.id !== 'default-consentimiento') return t;
  return {
    ...t,
    sections: t.sections.map((s) => ({
      ...s,
      questions: s.questions.map((q) => {
        if (q.type !== 'info' || !q.description) return q;
        const old = [OLD_CONSENT_OPENING, PREV_CONSENT_OPENING, TI_CONSENT_OPENING].find((o) => q.description!.includes(o));
        return old ? { ...q, description: q.description.replace(old, CONSENT_OPENING) } : q;
      }),
    })),
  };
}

/** v8: the business name written in texts becomes {{Nombre del negocio}}, set in Registros → Negocio. */
function withBusinessPlaceholder(t: FormTemplate): FormTemplate {
  const fix = (s: string | undefined) => s?.replace(/DANJORI\s+EST[EÉ]TIC(?![a-záéíóú])/gi, `{{${BUSINESS_PLACEHOLDER}}}`);
  return {
    ...t,
    description: fix(t.description),
    sections: t.sections.map((s) => ({
      ...s,
      description: fix(s.description),
      questions: s.questions.map((q) => ({ ...q, description: fix(q.description) })),
    })),
  };
}

/** v9: hides the default consent's "Datos del procedimiento" section in the document. */
function hideConsentDataSection(t: FormTemplate): FormTemplate {
  if (t.id !== 'default-consentimiento') return t;
  return { ...t, sections: t.sections.map((s) => (s.id === 'ci-datos' ? { ...s, hideInDocument: true } : s)) };
}

type PersistedV1 = { templates: FormTemplate[]; records: (FormRecord & { personal?: PersonalData & { fecha?: string } })[] };

/** v1 → v2: the date left personal data, and clients are created from existing records. */
function migrateV1(state: PersistedV1) {
  const clients: Client[] = [];
  const records = state.records.map((r) => {
    if (!r.personal?.nombre?.trim()) return { ...r, personal: r.personal ? pickPersonal(r.personal) : undefined };
    const personal = pickPersonal(r.personal);
    const key = `${personal.nombre.trim().toLowerCase()}|${personal.telefono.trim()}`;
    let client = clients.find((c) => `${c.nombre.trim().toLowerCase()}|${c.telefono.trim()}` === key);
    if (!client) {
      client = { ...personal, id: createId(), createdAt: r.createdAt, updatedAt: r.createdAt };
      clients.push(client);
    }
    return { ...r, personal, clientId: client.id };
  });
  return { templates: state.templates, records, clients };
}

export const useFormsStore = create<FormsState>()(
  persist(
    (set) => ({
      templates: DEFAULT_TEMPLATES,
      records: [],
      clients: [],
      professionals: [],
      negocio: '',
      setNegocio: (negocio) => set({ negocio }),
      saveTemplate: (template) =>
        set((s) => ({ templates: upsert(s.templates, { ...template, updatedAt: Date.now() }) })),
      deleteTemplate: (id) => set((s) => ({ templates: s.templates.filter((t) => t.id !== id) })),
      restoreDefaults: () =>
        set((s) => ({
          templates: [
            ...s.templates.filter((t) => !DEFAULT_TEMPLATES.some((d) => d.id === t.id)),
            ...DEFAULT_TEMPLATES,
          ],
        })),
      saveRecord: (record) => set((s) => ({ records: upsert(s.records, record) })),
      deleteRecord: (id) => set((s) => ({ records: s.records.filter((r) => r.id !== id) })),
      saveClient: (client) => set((s) => ({ clients: upsert(s.clients, { ...client, updatedAt: Date.now() }) })),
      // Documents already filled keep their copy of the client's data.
      deleteClient: (id) => set((s) => ({ clients: s.clients.filter((c) => c.id !== id) })),
      saveProfessional: (professional) =>
        set((s) => ({ professionals: upsert(s.professionals, { ...professional, updatedAt: Date.now() }) })),
      // Signed documents keep their copy of the professional's name and signature.
      deleteProfessional: (id) => set((s) => ({ professionals: s.professionals.filter((p) => p.id !== id) })),
    }),
    {
      name: 'danjori-forms',
      version: 9,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        templates: s.templates,
        records: s.records,
        clients: s.clients,
        professionals: s.professionals,
        negocio: s.negocio,
      }),
      migrate: (persisted, version) => {
        let state = persisted as FormsState;
        if (version < 2) state = migrateV1(persisted as PersistedV1) as unknown as FormsState;
        // v3: professionals.
        state = { ...state, professionals: state.professionals ?? [] };
        // v4: the consent's legal-representative part is only for minors (unless the text was edited).
        // v5: minors are identified with their T.I. in the consent. v6: "identificado/identificada" by sex.
        if (version < 6) state = { ...state, templates: state.templates.map(updateConsentOpening) };
        // v7: "Otro" is no longer a sex option; those clients are left without one, to choose again.
        if (version < 7)
          state = {
            ...state,
            clients: state.clients.map((c) => (/^\s*otro\s*$/i.test(c.sexo ?? '') ? { ...c, sexo: '' } : c)),
          };
        // v8: business name, used in every document (old ones too).
        if (version < 8)
          state = {
            ...state,
            negocio: state.negocio ?? '',
            templates: state.templates.map(withBusinessPlaceholder),
            records: state.records.map((r) => ({ ...r, template: withBusinessPlaceholder(r.template) })),
          };
        // v9: the consent's "Datos del procedimiento" is only used inside its text, so it isn't printed.
        if (version < 9)
          state = {
            ...state,
            templates: state.templates.map(hideConsentDataSection),
            records: state.records.map((r) => ({ ...r, template: hideConsentDataSection(r.template) })),
          };
        return state;
      },
    }
  )
);

export function useTemplates(kind: FormKind) {
  const templates = useFormsStore((s) => s.templates);
  return React.useMemo(
    () => templates.filter((t) => t.kind === kind).sort((a, b) => Number(!!a.isDefault) - Number(!!b.isDefault) || b.updatedAt - a.updatedAt),
    [templates, kind]
  );
}

export function useTemplate(id: string | undefined) {
  return useFormsStore((s) => s.templates.find((t) => t.id === id));
}

export function useRecord(id: string | undefined) {
  return useFormsStore((s) => s.records.find((r) => r.id === id));
}

export function useClient(id: string | undefined) {
  return useFormsStore((s) => s.clients.find((c) => c.id === id));
}

/** Clients sorted by name, filtered by name / phone / email. */
export function useClientSearch(query: string) {
  const clients = useFormsStore((s) => s.clients);
  return React.useMemo(() => {
    const q = normalize(query.trim());
    const sorted = [...clients].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    if (!q) return sorted;
    return sorted.filter((c) => [c.nombre, c.telefono, c.correo].some((v) => normalize(v).includes(q)));
  }, [clients, query]);
}

export function useProfessional(id: string | undefined) {
  return useFormsStore((s) => s.professionals.find((p) => p.id === id));
}

/** Professionals sorted by name, filtered by name / profession / phone. */
export function useProfessionalSearch(query: string) {
  const professionals = useFormsStore((s) => s.professionals);
  return React.useMemo(() => {
    const q = normalize(query.trim());
    const sorted = [...professionals].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    if (!q) return sorted;
    return sorted.filter((p) => [p.nombre, p.profesion, p.telefono].some((v) => normalize(v).includes(q)));
  }, [professionals, query]);
}

export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
