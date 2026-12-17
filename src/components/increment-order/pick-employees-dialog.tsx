import { CalendarCheck, Search, Users } from "lucide-react"
import { useMemo, useState } from "react"
import { Link } from "react-router"

import { Badge } from "@/components/reui/badge"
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
import { IconTile } from "@/components/reui/icon-tile"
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
import { formatDate } from "@/lib/dates"
import type { Employee } from "@/lib/db"
import { displayText, nextIncrement } from "@/lib/employees"
import { isDueBy } from "@/lib/increment-order"

const monthFormat = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
})

/** "Dec 2026" for an ISO date. */
function monthName(iso: string) {
  return monthFormat.format(new Date(`${iso}T00:00:00Z`))
}

function DueBadge({ employee, dueBy }: { employee: Employee; dueBy: string }) {
  const next = nextIncrement(employee)
  if (next === null) {
    return <Badge variant="outline">Pay details missing</Badge>
  }
  if (!next.ok) return <Badge variant="outline">No increment</Badge>
  return (
    <Badge
      variant={isDueBy(employee, dueBy) ? "warning-light" : "outline"}
      className="tabular-nums"
    >
      Due {formatDate(next.effectiveFrom)}
    </Badge>
  )
}

function PickList({
  employees,
  inOrder,
  dueBy,
  onAdd,
}: {
  employees: Employee[]
  inOrder: Set<string>
  dueBy: string
  onAdd: (employees: Employee[]) => void
}) {
  const [query, setQuery] = useState("")
  const [picked, setPicked] = useState<Set<string>>(() => new Set())

  const shown = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/)
    return employees.filter((employee) => {
      const text = [
        employee.pen,
        employee.name.en,
        employee.name.ml,
        employee.designation.en,
        employee.designation.ml,
      ]
        .join(" ")
        .toLowerCase()
      return words.every((word) => text.includes(word))
    })
  }, [employees, query])

  const due = employees.filter(
    (employee) => !inOrder.has(employee.id) && isDueBy(employee, dueBy)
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
        <Button
          variant="outline"
          disabled={due.length === 0}
          onClick={() =>
            setPicked(
              (current) =>
                new Set([...current, ...due.map((employee) => employee.id)])
            )
          }
        >
          <CalendarCheck />
          Pick {due.length} due by {monthName(dueBy)}
        </Button>
      </div>

      <ScrollArea className="h-80 rounded-lg border">
        {shown.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            No employee matches the search.
          </p>
        ) : (
          <ul className="divide-y">
            {shown.map((employee) => {
              const already = inOrder.has(employee.id)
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
                      <Badge variant="secondary">In this order</Badge>
                    ) : (
                      <DueBadge employee={employee} dueBy={dueBy} />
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
 * Picks saved employees to add to the order. "Due by" is the end of the
 * order's month: those whose next increment is drawn by then.
 */
export function PickEmployeesDialog({
  open,
  onOpenChange,
  employees,
  inOrder,
  dueBy,
  onAdd,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  employees: Employee[]
  /** Ids of employees already in the order. */
  inOrder: Set<string>
  /** The order's date. */
  dueBy: string
  onAdd: (employees: Employee[]) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* grid-cols-1 caps the grid track at the dialog's width, so the long
          names truncate instead of pushing the dialog off a phone screen. */}
      <DialogContent className="grid-cols-1 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Pick employees</DialogTitle>
          <DialogDescription>
            Their saved details fill the order. Anything missing is asked for in
            the order and saved back to the list.
          </DialogDescription>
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
                Add them on the Employees page, or type one in for this order.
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
            inOrder={inOrder}
            dueBy={dueBy}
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
