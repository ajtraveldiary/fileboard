import { FolderKanban } from "lucide-react"

export function App() {
  return (
    <div className="min-h-svh bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-4">
          <FolderKanban className="size-5" />
          <h1 className="text-lg font-semibold">FileBoard</h1>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8" />
    </div>
  )
}

export default App
