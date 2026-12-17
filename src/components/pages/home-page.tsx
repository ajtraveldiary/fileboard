import { useLiveQuery } from "dexie-react-hooks"
import { ArrowRight, Building2 } from "lucide-react"
import { Link } from "react-router"

import { PageHeader } from "@/components/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert"
import { Badge } from "@/components/reui/badge"
import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { documentCategories, documentTypes } from "@/lib/document-types"
import { getOfficeProfile } from "@/lib/office-profile"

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

      <div className="space-y-8">
        {documentCategories.map((category) => (
          <section key={category} className="space-y-3">
            <h2 className="text-sm font-medium text-muted-foreground">
              {category}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {documentTypes
                .filter((type) => type.category === category)
                .map((type) => (
                  <Card
                    key={type.id}
                    className={type.available ? undefined : "opacity-70"}
                  >
                    <CardHeader>
                      <CardTitle>{type.title}</CardTitle>
                      <CardDescription>{type.description}</CardDescription>
                    </CardHeader>
                    <CardFooter className="mt-auto">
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
                    </CardFooter>
                  </Card>
                ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
