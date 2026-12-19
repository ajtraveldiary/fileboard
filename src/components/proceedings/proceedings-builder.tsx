import { useLiveQuery } from "dexie-react-hooks"
import { Copy } from "lucide-react"
import { useEffect, type ComponentType } from "react"

import { NotFoundPage } from "@/components/pages/not-found-page"
import {
  ProceedingsEditor,
  type ProceedingsParts,
} from "@/components/proceedings/proceedings-editor"
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import { OfficeProfileSkeleton } from "@/components/skeletons"
import { useProceedingsSource } from "@/hooks/use-proceedings-source"
import { rememberPreset } from "@/lib/last-preset"
import { orderFileNumber, type ProceedingsForm } from "@/lib/proceedings"
import type { Preset, PresetErrors } from "@/lib/proceedings-preset"

/** What a preset shows on the builder's screen, beside its logic. */
export interface PresetScreen<
  Form extends ProceedingsForm,
  Errors extends PresetErrors,
> {
  preset: Preset<Form, Errors>
  /** Under the title: what the order is for. */
  description: string
  /** Where the problems are marked, under "N things to fix before saving". */
  problemsHint: string
  /** Under the subject: how the preset fills it in, if it does. */
  subjectHint?: string
  /** The alert on a copy of a saved order; a plain one when not given. */
  CopyNote?: ComponentType<{ form: Form; copiedFrom: string }>
  /** The preset's own sections, after the Order section. */
  Sections: ComponentType<ProceedingsParts<Form, Errors>>
}

function PlainCopyNote({ copiedFrom }: { form: unknown; copiedFrom: string }) {
  return (
    <Alert variant="info">
      <Copy />
      <AlertTitle>
        Copy of {copiedFrom || "a saved order"}, not saved yet
      </AlertTitle>
      <AlertDescription>
        The file number is cleared and the date is today. Check, then save.
      </AlertDescription>
    </Alert>
  )
}

/**
 * The proceedings builder on one preset: a new order at /documents/<preset>,
 * a saved one at /documents/<preset>/:id, a copy at ?copy=<id>.
 */
export function ProceedingsBuilder<
  Form extends ProceedingsForm,
  Errors extends PresetErrors,
>({ screen }: { screen: PresetScreen<Form, Errors> }) {
  const { preset, Sections, CopyNote } = screen
  const source = useProceedingsSource(preset.typeId)
  const ready = source.status === "ready" ? source : undefined
  const copyFrom = ready?.copy
    ? preset.toForm(ready.copy.document.data, ready.profile)
    : undefined
  // A copy moves the preset's own fields on, which may read the database
  // (the increment order reads the employees). Tagged with the id it was
  // made for, like the source.
  const copyId = ready?.copy?.id
  const copied = useLiveQuery(
    async () => ({
      copyId,
      form: copyFrom ? await preset.copy(copyFrom) : undefined,
    }),
    [copyId, ready !== undefined]
  )

  useEffect(() => rememberPreset(preset.typeId), [preset.typeId])

  if (source.status === "not-found") return <NotFoundPage />
  if (!ready || copied === undefined || copied.copyId !== copyId) {
    return (
      <div className="mx-auto max-w-7xl">
        <OfficeProfileSkeleton />
      </div>
    )
  }

  const { profile, documentId, saved, copy, startFrom } = ready
  const copiedFrom = copyFrom && orderFileNumber(copyFrom)
  const Note = CopyNote ?? PlainCopyNote

  return (
    <ProceedingsEditor<Form, Errors>
      key={copy ? `copy-${copy.id}` : (documentId ?? "new")}
      preset={preset}
      description={screen.description}
      initial={
        copied.form ??
        (saved
          ? preset.toForm(saved.data, profile)
          : startFrom
            ? preset.toForm(startFrom, profile)
            : preset.newForm(profile))
      }
      documentId={documentId}
      edited={saved?.edited}
      isCopy={copy !== undefined}
      profile={profile}
      problemsHint={screen.problemsHint}
      subjectHint={screen.subjectHint}
      notes={
        copiedFrom !== undefined
          ? (form) => <Note form={form} copiedFrom={copiedFrom} />
          : undefined
      }
    >
      {(parts) => <Sections {...parts} />}
    </ProceedingsEditor>
  )
}
