import { FolderKanban } from "lucide-react"

import { Badge } from "@/components/reui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import { Pattern as BadgeExample } from "@/components/examples/c-badge-1"
import { Pattern as ButtonExample } from "@/components/examples/c-button-1"
import { Pattern as CardExample } from "@/components/examples/c-card-1"
import { Pattern as DateRangeExample } from "@/components/examples/c-calendar-29"
import { Pattern as DataGridExample } from "@/components/examples/c-data-grid-22"
import { Pattern as DialogExample } from "@/components/examples/c-dialog-1"
import { Pattern as FileUploadExample } from "@/components/examples/c-file-upload-6"
import { Pattern as InputExample } from "@/components/examples/c-input-1"
import { Pattern as StepperExample } from "@/components/examples/c-stepper-10"
import { Pattern as TabsExample } from "@/components/examples/c-tabs-1"

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

export function App() {
  return (
    <div className="min-h-svh bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-4">
          <FolderKanban className="size-5" />
          <h1 className="text-lg font-semibold">FileBoard</h1>
          <Badge variant="secondary">ReUI + Base UI</Badge>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <Tabs defaultValue="files" className="gap-6">
          <TabsList>
            <TabsTrigger value="files">Files</TabsTrigger>
            <TabsTrigger value="upload">Upload</TabsTrigger>
            <TabsTrigger value="workflow">Workflow</TabsTrigger>
            <TabsTrigger value="elements">Elements</TabsTrigger>
          </TabsList>

          <TabsContent value="files" className="flex flex-col gap-6">
            <Section
              title="Date range"
              description="Filter files by date (ReUI calendar range picker)."
            >
              <DateRangeExample />
            </Section>
            <Section
              title="Files"
              description="TanStack-powered ReUI Data Grid."
            >
              <DataGridExample />
            </Section>
          </TabsContent>

          <TabsContent value="upload">
            <Section title="Upload files" description="ReUI file upload.">
              <FileUploadExample />
            </Section>
          </TabsContent>

          <TabsContent value="workflow">
            <Section title="Review workflow" description="ReUI Stepper.">
              <StepperExample />
            </Section>
          </TabsContent>

          <TabsContent value="elements" className="grid gap-6 md:grid-cols-2">
            <Section title="Buttons">
              <ButtonExample />
            </Section>
            <Section title="Badges">
              <BadgeExample />
            </Section>
            <Section title="Input">
              <InputExample />
            </Section>
            <Section title="Dialog">
              <DialogExample />
            </Section>
            <Section title="Tabs">
              <TabsExample />
            </Section>
            <Section title="Card">
              <CardExample />
            </Section>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}

export default App
