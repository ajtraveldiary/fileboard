import { useLiveQuery } from "dexie-react-hooks"
import { CircleCheck, CircleX, Printer, ShieldCheck } from "lucide-react"
import { useEffect, useState } from "react"
import { Link } from "react-router"

import { PageHeader } from "@/components/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import { Badge } from "@/components/reui/badge"
import {
  Frame,
  FrameDescription,
  FrameFooter,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/reui/frame"
import { Button, buttonVariants } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import {
  getPersistence,
  getStorageCounts,
  requestPersistence,
  runStorageCheck,
  type PersistenceState,
  type StorageCheckResult,
} from "@/lib/storage"

const persistenceText: Record<PersistenceState, string> = {
  persisted: "Protected",
  "not-persisted": "Not protected",
  unsupported: "Not supported by this browser",
}

function LocalDataCard() {
  const counts = useLiveQuery(getStorageCounts)
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<StorageCheckResult>()

  async function check() {
    setChecking(true)
    setResult(await runStorageCheck())
    setChecking(false)
  }

  const rows = [
    ["Office profile", counts?.officeProfile],
    ["Employees", counts?.employees],
    ["Saved documents", counts?.documents],
  ] as const

  return (
    <Frame>
      <FrameHeader>
        <FrameTitle role="heading" aria-level={2}>
          Local data
        </FrameTitle>
        <FrameDescription>
          Everything is stored in this browser. Nothing is sent to a server.
        </FrameDescription>
      </FrameHeader>
      <FramePanel className="space-y-4">
        <dl className="grid grid-cols-3 gap-4">
          {rows.map(([label, value]) => (
            <div key={label} className="space-y-1">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="text-2xl font-semibold tabular-nums">
                {value ?? <Skeleton className="h-8 w-10" />}
              </dd>
            </div>
          ))}
        </dl>
        {result &&
          (result.ok ? (
            <Alert variant="success">
              <CircleCheck />
              <AlertTitle>Storage works</AlertTitle>
              <AlertDescription>
                A test record was saved, read back and removed in{" "}
                {Math.round(result.milliseconds)} ms.
              </AlertDescription>
            </Alert>
          ) : (
            <Alert variant="destructive">
              <CircleX />
              <AlertTitle>Storage check failed</AlertTitle>
              <AlertDescription>{result.error}</AlertDescription>
            </Alert>
          ))}
      </FramePanel>
      <FrameFooter className="items-start">
        <Button variant="outline" onClick={check} disabled={checking}>
          {checking ? (
            <>
              <Spinner data-icon="inline-start" />
              Checking storage…
            </>
          ) : (
            "Run storage check"
          )}
        </Button>
      </FrameFooter>
    </Frame>
  )
}

function PersistenceCard() {
  const [state, setState] = useState<PersistenceState>()

  useEffect(() => {
    getPersistence().then(setState)
  }, [])

  return (
    <Frame>
      <FrameHeader>
        <FrameTitle role="heading" aria-level={2}>
          Keep data safe
        </FrameTitle>
        <FrameDescription>
          Browsers may clear site data when the disk is full. Protection asks
          the browser to keep FileBoard's data.
        </FrameDescription>
      </FrameHeader>
      <FramePanel>
        {state ? (
          <Badge variant={state === "persisted" ? "success" : "secondary"}>
            {persistenceText[state]}
          </Badge>
        ) : (
          <Skeleton className="h-5 w-24 rounded-full" />
        )}
      </FramePanel>
      {state === "not-persisted" && (
        <FrameFooter className="items-start">
          <Button
            variant="outline"
            onClick={async () => setState(await requestPersistence())}
          >
            <ShieldCheck />
            Protect my data
          </Button>
        </FrameFooter>
      )}
    </Frame>
  )
}

function PrintCheckCard() {
  return (
    <Frame>
      <FrameHeader>
        <FrameTitle role="heading" aria-level={2}>
          Fonts and printing
        </FrameTitle>
        <FrameDescription>
          A sample A4 page in English and Malayalam, to check fonts and print
          margins.
        </FrameDescription>
      </FrameHeader>
      <FrameFooter className="items-start">
        <Link
          to="/settings/print-check"
          className={buttonVariants({ variant: "outline" })}
        >
          <Printer />
          Open sample page
        </Link>
      </FrameFooter>
    </Frame>
  )
}

export function SettingsPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" />
      <div className="grid gap-4">
        <LocalDataCard />
        <PersistenceCard />
        <PrintCheckCard />
      </div>
    </div>
  )
}
