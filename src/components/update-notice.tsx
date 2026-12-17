import { RefreshCw } from "lucide-react"
import { useState } from "react"

import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/components/reui/alert"
import { Button } from "@/components/ui/button"
import { useNewVersion } from "@/hooks/use-new-version"

/** Asks the clerk to reload when a newer version of the app is deployed. */
export function UpdateNotice() {
  const available = useNewVersion()
  const [dismissed, setDismissed] = useState(false)
  if (!available || dismissed) return null

  return (
    <div className="fixed right-4 bottom-4 left-4 z-50 sm:left-auto sm:w-md print:hidden">
      <Alert variant="info" className="bg-popover shadow-lg">
        <RefreshCw />
        <AlertTitle>A new version of FileBoard is ready</AlertTitle>
        <AlertDescription>
          Reload to use it. Anything on this page that is not saved yet will be
          lost.
        </AlertDescription>
        <AlertAction>
          <Button variant="ghost" size="sm" onClick={() => setDismissed(true)}>
            Later
          </Button>
          <Button size="sm" onClick={() => window.location.reload()}>
            Reload
          </Button>
        </AlertAction>
      </Alert>
    </div>
  )
}
