/**
 * The proceedings builder: one order screen for every proceeding, with
 * presets. A preset (annual increment, general, later leave sanction…)
 * gives only its content: the subject, "Read" and "To" it starts with, its
 * own fields, their checks and the body it prints between No. / Date and
 * the signature. The builder does the rest the same way for every preset:
 * a new order, a saved one read back, Start over, switching language,
 * moving to another preset, the text (heading, Sub, Read, No. / Date, the
 * body, signature, To, Copy to), the file name, saving, and what the Saved
 * documents list shows.
 */

import type { Table } from "dexie"

import { todayIso } from "@/lib/dates"
import {
  db,
  type DocumentLanguage,
  type OfficeProfile,
  type SavedDocument,
} from "@/lib/db"
import type { DocBlock, DocModel } from "@/lib/doc-blocks"
import { defineDocument, type DocumentKind } from "@/lib/documents/definition"
import { exportFileName } from "@/lib/export-document"
import {
  carriedToPreset,
  followAutoSubject,
  keepProceedings,
  keptOnStartOver,
  newProceedings,
  orderFileNumber,
  putProceedings,
  sameLines,
  savedOfficeAndOfficer,
  switchLanguage,
  type ProceedingsDefaults,
  type ProceedingsErrors,
  type ProceedingsForm,
} from "@/lib/proceedings"
import { proceedingsEnd, proceedingsHead } from "@/lib/proceedings-text"

/** A preset's own fields: the form without the shared ones. */
export type PresetContent<Form extends ProceedingsForm> = Omit<
  Form,
  keyof ProceedingsForm
>

/** The problems of an order: the Order section's and the preset's own. */
export interface PresetErrors {
  order: ProceedingsErrors
}

/** What a preset gives the builder. */
export interface PresetDefinition<
  Form extends ProceedingsForm,
  Errors extends PresetErrors,
> {
  /** The id in the address, /documents/<typeId>, and in saved documents. */
  typeId: string
  /** "Annual increment order": the screen's title and the files' name. */
  orderTitle: string
  /** The subject, "Read" and "To" a new order starts with. */
  defaults: ProceedingsDefaults
  /** The preset's own fields, empty. */
  content: () => PresetContent<Form>
  /** A saved order's own fields with anything missing filled in. */
  readContent?: (saved: Partial<Form>) => PresetContent<Form>
  /**
   * A subject written from the form (e.g. from the employees), kept up to
   * date until the clerk changes it by hand.
   */
  autoSubject?: (form: Form) => string
  validate: (form: Form) => Errors
  countErrors: (errors: Errors) => number
  /** The "Read" list as printed; the form's own list when not given. */
  readList?: (form: Form) => string[]
  /** The body of the order, between No. / Date and the signature. */
  body: (form: Form, references: string[]) => DocBlock[]
  /**
   * A new order copied from a saved one, file number cleared and dated
   * `today` already; the preset moves its own fields on (e.g. to the next
   * increment).
   */
  copy?: (form: Form, today: string) => Form | Promise<Form>
  /**
   * What saving does with the preset's own fields, inside the save's
   * transaction (which also holds `tables`): the fields as saved, and lines
   * for the "Order saved." notice.
   */
  keep?: {
    tables: Table[]
    run: (
      form: Form,
      now: number
    ) => Promise<{ content: PresetContent<Form>; notices: string[] }>
  }
  /** The saved document's title: "Annual increment A1-55/2026/DMO · 2 employees". */
  savedTitle: (form: Form) => string
  /** Names of the people the order is about, in its language. */
  people?: (form: Form) => string[]
  /** More words the search finds a saved order by. */
  keywords?: (form: Form) => string[]
}

export type PresetSaveResult<Errors> =
  | { ok: true; document: SavedDocument; notice: string }
  | { ok: false; errors: Errors }

/** A preset with everything the builder does for it. */
export interface Preset<
  Form extends ProceedingsForm,
  Errors extends PresetErrors,
> {
  typeId: string
  orderTitle: string
  newForm: (
    profile: OfficeProfile | null,
    language?: DocumentLanguage,
    today?: string
  ) => Form
  /** A saved (or carried) form with anything missing filled in. */
  toForm: (data: unknown, profile?: OfficeProfile | null) => Form
  /** A new order keeping the office, officer, language and Copy to. */
  startOver: (form: Form, today?: string) => Form
  switchLanguage: (
    form: Form,
    profile: OfficeProfile | null,
    language: DocumentLanguage
  ) => Form
  /** The form after a change, with the subject kept up to date. */
  follow?: (previous: Form, next: Form) => Form
  copy: (form: Form, today?: string) => Promise<Form>
  validate: (form: Form) => Errors
  countErrors: (errors: Errors) => number
  toText: (form: Form) => DocModel
  fileName: (form: Form) => string
  save: (form: Form, id?: string) => Promise<PresetSaveResult<Errors>>
  /**
   * Whether moving to another preset loses something: own fields filled
   * in, or a subject or "Read" list changed by hand.
   */
  losesOnSwitch: (form: Form) => boolean
  /** What another preset starts with when the clerk moves to it. */
  carry: (form: Form, fromSaved: boolean) => Partial<ProceedingsForm>
  /** The preset as the shared pages (Saved documents, Edit text) see it. */
  kind: DocumentKind
}

export function definePreset<
  Form extends ProceedingsForm,
  Errors extends PresetErrors,
>(definition: PresetDefinition<Form, Errors>): Preset<Form, Errors> {
  const { typeId, orderTitle, defaults, autoSubject } = definition

  const withSubject = (form: Form): Form =>
    autoSubject ? { ...form, subject: autoSubject(form) } : form
  const freshSubject = (form: Form) =>
    autoSubject ? autoSubject(form) : defaults.subject[form.language]

  const newForm: Preset<Form, Errors>["newForm"] = (
    profile,
    language = "en",
    today = todayIso()
  ) =>
    withSubject({
      ...newProceedings(profile, defaults, language, today),
      ...definition.content(),
    } as Form)

  const toForm: Preset<Form, Errors>["toForm"] = (data, profile = null) => {
    const saved = (data ?? {}) as Partial<Form>
    const form: Form = {
      ...newForm(null, saved.language ?? "en"),
      ...saved,
      ...savedOfficeAndOfficer(saved, profile),
      ...definition.readContent?.(saved),
    }
    // A form carried from another preset has no subject of this one yet.
    return saved.subject === undefined ? withSubject(form) : form
  }

  const toText = (form: Form): DocModel => {
    const references = definition.readList?.(form) ?? form.references
    return {
      language: form.language,
      blocks: [
        ...proceedingsHead(form, references),
        ...definition.body(form, references),
        ...proceedingsEnd(form),
      ],
    }
  }

  const fileName = (form: Form) =>
    exportFileName(orderTitle, form.fileNo.trim() ? orderFileNumber(form) : "")

  const emptyContent = JSON.stringify(definition.content())
  const ownFields = (form: Form) =>
    Object.fromEntries(
      Object.keys(definition.content()).map((key) => [
        key,
        form[key as keyof Form],
      ])
    )

  return {
    typeId,
    orderTitle,
    newForm,
    toForm,
    startOver: (form, today = todayIso()) =>
      withSubject({
        ...newForm(null, form.language, today),
        ...keptOnStartOver(form),
      }),
    switchLanguage: (form, profile, language) => {
      const next = switchLanguage(form, profile, language, defaults)
      return autoSubject && form.subject === autoSubject(form)
        ? withSubject(next)
        : next
    },
    follow: autoSubject && followAutoSubject(autoSubject),
    copy: async (form, today = todayIso()) => {
      const cleared: Form = {
        ...form,
        fileNo: "",
        fileYear: today.slice(0, 4),
        orderDate: today,
      }
      return definition.copy ? definition.copy(cleared, today) : cleared
    },
    validate: definition.validate,
    countErrors: definition.countErrors,
    toText,
    fileName,
    save: (input, id) => {
      const tables = [
        db.documents,
        db.officeProfile,
        ...(definition.keep?.tables ?? []),
      ]
      return db.transaction("rw", tables, async () => {
        const errors = definition.validate(input)
        if (definition.countErrors(errors) > 0) {
          return { ok: false as const, errors }
        }
        const now = Date.now()
        const kept = await definition.keep?.run(input, now)
        const { fields, addedToProfile } = await keepProceedings(input)
        const form = { ...input, ...fields, ...kept?.content } as Form
        const document = await putProceedings(
          typeId,
          definition.savedTitle(form),
          form,
          id,
          now
        )
        const notice = [
          "Order saved.",
          ...(kept?.notices ?? []),
          ...(addedToProfile > 0 ? ["Office profile updated."] : []),
        ].join(" ")
        return { ok: true as const, document, notice }
      })
    },
    losesOnSwitch: (form) =>
      JSON.stringify(ownFields(form)) !== emptyContent ||
      form.subject.trim() !== freshSubject(form).trim() ||
      !sameLines(form.references, defaults.references[form.language]),
    carry: (form, fromSaved) => carriedToPreset(form, defaults, fromSaved),
    kind: defineDocument<Form>({
      typeId,
      canEditText: true,
      toForm,
      toText,
      fileName,
      summary: (form) => ({
        reference: orderFileNumber(form) || form.fileNo,
        date: form.orderDate,
        people: definition.people?.(form) ?? [],
        keywords: [...(definition.keywords?.(form) ?? []), form.subject],
      }),
    }),
  }
}
