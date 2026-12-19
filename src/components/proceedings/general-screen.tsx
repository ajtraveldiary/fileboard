import type { PresetScreen } from "@/components/proceedings/proceedings-builder"
import type { ProceedingsParts } from "@/components/proceedings/proceedings-editor"
import {
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/reui/frame"
import { TextField } from "@/components/text-field"
import {
  generalProceeding,
  type GeneralProceedingErrors,
  type GeneralProceedingForm,
} from "@/lib/presets/general"

/** The body of the order, typed by the clerk. */
function BodySection({
  form,
  patch,
  errors,
}: ProceedingsParts<GeneralProceedingForm, GeneralProceedingErrors>) {
  return (
    <Frame>
      <FrameHeader>
        <FrameTitle role="heading" aria-level={2}>
          Body
        </FrameTitle>
        <FrameDescription>
          What the order says, between the No. / Date line and the signature.
        </FrameDescription>
      </FrameHeader>
      <FramePanel>
        <TextField
          id="order-body"
          label="Body of the order"
          required
          lang={form.language}
          multiline
          rows={10}
          description="Each line prints as a paragraph."
          value={form.body}
          error={errors?.order.body}
          onChange={(event) => patch({ body: event.target.value })}
        />
      </FramePanel>
    </Frame>
  )
}

/** The general preset on the builder's screen. */
export const generalScreen: PresetScreen<
  GeneralProceedingForm,
  GeneralProceedingErrors
> = {
  preset: generalProceeding,
  description:
    "Any order there is no preset for yet: type the subject, Read and body. The heading, number, signature and Copy to are laid out for you.",
  problemsHint: "They are marked in the order details and the body.",
  Sections: BodySection,
}
