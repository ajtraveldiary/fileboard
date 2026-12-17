import { ArrowRight } from "lucide-react"
import { Link } from "react-router"

import { PageHeader } from "@/components/page-header"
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

export function HomePage() {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Documents"
        description="Pick a document, fill in the details, and download it ready to sign."
      />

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
