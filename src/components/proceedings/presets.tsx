/**
 * The builder's screen of each preset, by type id. A preset listed in
 * `lib/documents/registry.ts` adds its screen here.
 */

import type { ComponentType } from "react"

import { incrementScreen } from "@/components/increment-order/increment-screen"
import { generalScreen } from "@/components/proceedings/general-screen"
import { ProceedingsBuilder } from "@/components/proceedings/proceedings-builder"

export const presetPages: Record<string, ComponentType> = {
  [incrementScreen.preset.typeId]: () => (
    <ProceedingsBuilder screen={incrementScreen} />
  ),
  [generalScreen.preset.typeId]: () => (
    <ProceedingsBuilder screen={generalScreen} />
  ),
}
