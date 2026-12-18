import { useLiveQuery } from "dexie-react-hooks"
import { CircleCheck, CircleX } from "lucide-react"
import { useSearchParams } from "react-router"

import { CopyToTab } from "@/components/office-profile/copy-to-tab"
import { OfficersTab } from "@/components/office-profile/officers-tab"
import { OfficesTab } from "@/components/office-profile/offices-tab"
import { PageHeader } from "@/components/page-header"
import { OfficeProfileSkeleton } from "@/components/skeletons"
import { Badge } from "@/components/reui/badge"
import {
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/reui/frame"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { DocumentLanguage, OfficeProfile } from "@/lib/db"
import { getOfficeProfile, missingProfileFields } from "@/lib/office-profile"

const languages: { code: DocumentLanguage; label: string }[] = [
  { code: "en", label: "English" },
  { code: "ml", label: "മലയാളം" },
]

function ReadinessCard({ profile }: { profile: OfficeProfile | null }) {
  return (
    <Frame spacing="sm">
      <FrameHeader>
        <FrameTitle role="heading" aria-level={2}>
          Ready for orders
        </FrameTitle>
        <FrameDescription>
          An order can be made in a language once the default office, the
          default officer and every Copy to line are filled in it.
        </FrameDescription>
      </FrameHeader>
      <FramePanel className="grid gap-3 sm:grid-cols-2">
        {languages.map(({ code, label }) => {
          const missing = missingProfileFields(profile, code)
          return (
            <div key={code} className="flex items-start gap-2 text-sm">
              {missing.length === 0 ? (
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" />
              ) : (
                <CircleX className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              )}
              <div>
                <p className="font-medium">{label}</p>
                <p className="text-muted-foreground">
                  {missing.length === 0
                    ? "Ready"
                    : `Missing: ${missing.join(", ")}`}
                </p>
              </div>
            </div>
          )
        })}
      </FramePanel>
    </Frame>
  )
}

const tabs = ["office", "officers", "copy-to"] as const
type Tab = (typeof tabs)[number]

const isTab = (value: string | null): value is Tab =>
  tabs.includes(value as Tab)

function ProfileTabs({ profile }: { profile: OfficeProfile | null }) {
  const [params, setParams] = useSearchParams()
  const requested = params.get("tab")
  const tab: Tab = isTab(requested) ? requested : "office"

  const items: { value: Tab; label: string; count: number }[] = [
    { value: "office", label: "Office", count: profile?.offices.length ?? 0 },
    {
      value: "officers",
      label: "Issuing officer",
      count: profile?.officers.length ?? 0,
    },
    { value: "copy-to", label: "Copy to", count: profile?.copyTo.length ?? 0 },
  ]

  return (
    <Tabs
      value={tab}
      onValueChange={(value) =>
        setParams(value === "office" ? {} : { tab: String(value) }, {
          replace: true,
        })
      }
    >
      <TabsList variant="line" className="mb-3.5">
        {items.map((item) => (
          <TabsTrigger key={item.value} value={item.value} className="gap-2">
            {item.label}
            {item.count > 0 && (
              <Badge variant="primary-light" size="sm">
                {item.count}
              </Badge>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="office" className="min-w-0">
        <OfficesTab
          offices={profile?.offices ?? []}
          defaultId={profile?.defaultOfficeId ?? ""}
        />
      </TabsContent>
      <TabsContent value="officers" className="min-w-0">
        <OfficersTab
          officers={profile?.officers ?? []}
          defaultId={profile?.defaultOfficerId ?? ""}
        />
      </TabsContent>
      <TabsContent value="copy-to" className="min-w-0">
        <CopyToTab entries={profile?.copyTo ?? []} />
      </TabsContent>
    </Tabs>
  )
}

export function OfficeProfilePage() {
  const profile = useLiveQuery(getOfficeProfile)

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Office profile"
        description="Offices, issuing officers and the Copy to list, saved once and used in every order. Click a row to see and edit it. Each order picks the default unless you choose another."
      />
      {profile === undefined ? (
        <OfficeProfileSkeleton />
      ) : (
        <div className="flex flex-col gap-4">
          <ReadinessCard profile={profile} />
          <ProfileTabs profile={profile} />
        </div>
      )}
    </div>
  )
}
