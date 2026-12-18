import { useLiveQuery } from "dexie-react-hooks"
import { ArrowRight, Building2 } from "lucide-react"
import { Link } from "react-router"

import { PageHeader } from "@/components/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import { Badge } from "@/components/reui/badge"
import {
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/reui/frame"
import { buttonVariants } from "@/components/ui/button"
import { documentCategories, documentTypes } from "@/lib/document-types"
import { getOfficeProfile } from "@/lib/office-profile"
import { cn } from "@/lib/utils"

function OfficeProfileNotice() {
  const profile = useLiveQuery(getOfficeProfile)
  // Hidden while loading, and once an office is saved.
  if (profile === undefined || (profile && profile.offices.length > 0)) {
    return null
  }

  return (
    <Alert variant="info" className="mb-6">
      <Building2 />
      <AlertTitle>Set up your office profile first</AlertTitle>
      <AlertDescription>
        Office, issuing officer and "Copy to" list are entered once and used in
        every order.{" "}
        <Link to="/office" className="font-medium underline underline-offset-4">
          Open office profile
        </Link>
      </AlertDescription>
    </Alert>
  )
}

export function HomePage() {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Documents"
        description="Pick a document, fill in the details, and download it ready to sign."
      />
      <OfficeProfileNotice />

      <div className="space-y-6">
        {documentCategories.map((category) => (
          <Frame
            key={category}
            role="region"
            aria-label={category}
            className="w-full"
          >
            <FrameHeader>
              <FrameTitle role="heading" aria-level={2}>
                {category}
              </FrameTitle>
            </FrameHeader>
            <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
              {documentTypes
                .filter((type) => type.category === category)
                .map((type) => (
                  <FramePanel
                    key={type.id}
                    className={cn(
                      "flex flex-col gap-4",
                      !type.available && "opacity-70"
                    )}
                  >
                    <div className="space-y-1">
                      <h3 className="text-sm font-semibold">{type.title}</h3>
                      <FrameDescription>{type.description}</FrameDescription>
                    </div>
                    <div className="mt-auto">
                      {type.available ? (
                        <Link
                          to={`/documents/${type.id}`}
                          className={buttonVariants()}
                        >
                          Start
                          <ArrowRight />
                        </Link>
                      ) : (
                        <Badge variant="secondary">Coming soon</Badge>
                      )}
                    </div>
                  </FramePanel>
                ))}
            </div>
          </Frame>
        ))}
      </div>
    </div>
  )
}
