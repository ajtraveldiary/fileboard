import { useEffect, useRef, useState } from "react"

import { DocView } from "@/components/doc-view"
import { Badge } from "@/components/reui/badge"
import {
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/reui/frame"
import type { OfficeProfile } from "@/lib/db"
import { countMissing } from "@/lib/doc-blocks"
import type { IncrementOrderForm } from "@/lib/increment-order"
import { incrementOrderDocument } from "@/lib/increment-order-document"

/** Width of an A4 sheet in CSS pixels (210 mm at 96 dpi). */
const a4Width = (210 / 25.4) * 96

/** How much to shrink the sheet so it fits the width of `ref`. */
function useFitScale() {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width
      setScale(width > 0 ? Math.min(1, width / a4Width) : 1)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return { ref, scale }
}

/** The order on A4 paper, redrawn as the form changes. */
export function OrderPreview({
  form,
  profile,
}: {
  form: IncrementOrderForm
  profile: OfficeProfile | null
}) {
  const model = incrementOrderDocument(form, profile)
  const gaps = countMissing(model)
  const { ref, scale } = useFitScale()

  return (
    <Frame spacing="sm" className="w-full">
      <FrameHeader>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-col">
            <FrameTitle>Preview</FrameTitle>
            <FrameDescription>
              A4, as the order will print. Changes show as you type.
            </FrameDescription>
          </div>
          {gaps > 0 ? (
            <Badge variant="warning-light">
              {gaps === 1 ? "1 gap to fill" : `${gaps} gaps to fill`}
            </Badge>
          ) : (
            <Badge variant="success-light">Complete</Badge>
          )}
        </div>
      </FrameHeader>
      <FramePanel className="bg-muted/40">
        <div ref={ref} className="w-full">
          <div style={{ zoom: scale }}>
            <DocView model={model} />
          </div>
        </div>
      </FramePanel>
    </Frame>
  )
}
