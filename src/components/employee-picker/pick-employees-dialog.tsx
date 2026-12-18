import { Search, Users } from "lucide-react"
import { useMemo, useState, type ReactNode } from "react"
import { Link } from "react-router"

import { Badge } from "@/components/reui/badge"
import { IconTile } from "@/components/reui/icon-tile"
import { Button, buttonVariants } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { Employee } from "@/lib/db"
import { displayText, employeeMatches } from "@/lib/employees"

/** A button that ticks a group of employees at once. */
export interface QuickPick {
  icon: ReactNode
  /** The button's text, given how many it would tick. */
  label: (count: number) => string
  /** Whether an employee is in the group. */
  includes: (employee: Employee) => boolean
}

function PickList({
  employees,
  taken,
  documentName,
  status,
  quickPick,
  onAdd,
}: {
  employees: Employee[]
  taken: Set<string>
  documentName: string
  status?: (employee: Employee) => ReactNode
  quickPick?: QuickPick
  onAdd: (employees: Employee[]) => void
}) {
  const [query, setQuery] = useState("")
  const [picked, setPicked] = useState<Set<string>>(() => new Set())

  const shown = useMemo(
    () => employees.filter((employee) => employeeMatches(employee, query)),
    [employees, query]
  )

  const group = useMemo(
    () =>
      quickPick
        ? employees.filter(
            (employee) =>
              !taken.has(employee.id) && quickPick.includes(employee)
          )
        : [],
    [employees, taken, quickPick]
  )

  function toggle(id: string, on: boolean) {
    setPicked((current) => {
      const next = new Set(current)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="min-w-48 flex-1">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label="Search employees"
            placeholder="PEN, name or designation"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </InputGroup>
        {quickPick && (
          <Button
            variant="outline"
            disabled={group.length === 0}
            onClick={() =>
              setPicked(
                (current) =>
                  new Set([...current, ...group.map((employee) => employee.id)])
              )
            }
          >
            {quickPick.icon}
            {quickPick.label(group.length)}
          </Button>
        )}
      </div>

      <ScrollArea className="h-80 rounded-lg border">
        {shown.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            No employee matches the search.
          </p>
        ) : (
          <ul className="divide-y">
            {shown.map((employee) => {
              const already = taken.has(employee.id)
              const id = `pick-${employee.id}`
              return (
                <li key={employee.id}>
                  <label
                    htmlFor={id}
                    className="flex cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/50 has-disabled:cursor-default has-disabled:opacity-60"
                  >
                    <Checkbox
                      id={id}
                      checked={already || picked.has(employee.id)}
                      disabled={already}
                      onCheckedChange={(checked) =>
                        toggle(employee.id, checked === true)
                      }
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">
                        {displayText(employee.name)}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        <span className="tabular-nums">{employee.pen}</span> ·{" "}
                        {displayText(employee.designation)}
                      </div>
                    </div>
                    {already ? (
                      <Badge variant="secondary">In this {documentName}</Badge>
                    ) : (
                      status?.(employee)
                    )}
                  </label>
                </li>
              )
            })}
          </ul>
        )}
      </ScrollArea>

      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
        <Button
          disabled={picked.size === 0}
          onClick={() =>
            onAdd(employees.filter((employee) => picked.has(employee.id)))
          }
        >
          Add {picked.size || ""} employee{picked.size === 1 ? "" : "s"}
        </Button>
      </DialogFooter>
    </>
  )
}

/**
 * Picks saved employees to add to a document, searched by PEN, name or
 * designation. Employees already in it show ticked and cannot be picked
 * again.
 */
export function PickEmployeesDialog({
  open,
  onOpenChange,
  employees,
  taken,
  onAdd,
  documentName = "order",
  description,
  status,
  quickPick,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  employees: Employee[]
  /** Ids of employees already in the document. */
  taken: Set<string>
  onAdd: (employees: Employee[]) => void
  /** What the document is called in the dialog: "In this order". */
  documentName?: string
  description: string
  /** Shown at the end of each employee not yet in, such as a due date. */
  status?: (employee: Employee) => ReactNode
  quickPick?: QuickPick
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* grid-cols-1 caps the grid track at the dialog's width, so the long
          names truncate instead of pushing the dialog off a phone screen. */}
      <DialogContent className="grid-cols-1 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Pick employees</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {employees.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia>
                <IconTile variant="frame" size="lg" aria-hidden="true">
                  <Users />
                </IconTile>
              </EmptyMedia>
              <EmptyTitle>No saved employees</EmptyTitle>
              <EmptyDescription>
                Add them on the Employees page, or type one in for this{" "}
                {documentName}.
              </EmptyDescription>
            </EmptyHeader>
            <Link
              to="/employees"
              className={buttonVariants({ variant: "outline" })}
            >
              Go to Employees
            </Link>
          </Empty>
        ) : (
          // The dialog unmounts its content when closed, so each opening
          // starts with none picked.
          <PickList
            employees={employees}
            taken={taken}
            documentName={documentName}
            status={status}
            quickPick={quickPick}
            onAdd={(picked) => {
              onAdd(picked)
              onOpenChange(false)
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
