import { describe, expect, it } from "vitest"

import {
  blankLabel,
  certificateFileName,
  countBlanks,
  emptyBlank,
  certificateText,
  linesChanged,
  newCertificate,
  newCertificateLine,
  presetLines,
  printedLines,
  startOverCertificate,
  statementText,
  toCertificateForm,
  validateCertificate,
  withPreset,
  type BillCertificateForm,
} from "@/lib/certificates/bill-certificate"
import { countMissing, plainText, type DocBlock } from "@/lib/doc-blocks"

function filled(changes: Partial<BillCertificateForm> = {}) {
  return {
    ...newCertificate(null, "salary-bill", "2026-12-19"),
    officeName: "District Medical Office",
    ddoCode: "1234567890",
    place: "Kannur",
    officerName: "Dr. A. Kumar",
    officerDesignation: "District Medical Officer",
    ...changes,
  }
}

const blockText = (block: DocBlock) =>
  block.type === "paragraph"
    ? plainText(block.content)
    : block.type === "list"
      ? block.items.map(plainText).join(" | ")
      : block.type === "signature"
        ? block.lines.map(plainText).join(" | ")
        : ""

describe("bill certificate", () => {
  it("starts with the preset's ticked statements", () => {
    const form = newCertificate(null)
    expect(form.presetId).toBe("salary-bill")
    expect(form.lines.length).toBeGreaterThan(5)
    expect(form.lines.some((line) => !line.on)).toBe(true)
    expect(linesChanged(form)).toBe(false)
  })

  it("prints only ticked statements with text", () => {
    const form = filled({
      lines: [
        { ...newCertificateLine("Certified that A."), on: true },
        { ...newCertificateLine("Certified that B."), on: false },
        newCertificateLine("  "),
      ],
    })
    expect(printedLines(form)).toEqual([["Certified that A."]])
    expect(validateCertificate(form).lines).toMatch(/empty/)
  })

  it("prints the heading, statements, date and signature", () => {
    const text = certificateText(filled()).blocks.map(blockText)
    expect(text[0]).toBe("DISTRICT MEDICAL OFFICE")
    expect(text[1]).toBe("DDO Code: 1234567890")
    expect(text[2]).toBe("CERTIFICATES")
    expect(text[3]).toContain("NPS particulars")
    expect(text[3]).not.toContain("Festival Allowance")
    expect(text).toContain("Place: Kannur")
    expect(text).toContain("Date: 19.12.2026")
    expect(text.at(-1)).toBe("Dr. A. Kumar | District Medical Officer")
  })

  it("says CERTIFICATE for one statement and leaves out an empty DDO code", () => {
    const form = filled({
      ddoCode: "",
      lines: [newCertificateLine("Certified that A.")],
    })
    const text = certificateText(form).blocks.map(blockText)
    expect(text[1]).toBe("CERTIFICATE")
  })

  it("asks for the office, officer and a statement", () => {
    const errors = validateCertificate({
      ...newCertificate(null),
      lines: [],
    })
    expect(Object.keys(errors).sort()).toEqual([
      "lines",
      "officeName",
      "officerDesignation",
      "officerName",
    ])
    expect(validateCertificate(filled())).toEqual({})
  })

  it("knows when the statements differ from the preset", () => {
    const form = filled()
    expect(linesChanged(form)).toBe(false)
    const unticked = {
      ...form,
      lines: form.lines.map((line, i) =>
        i === 0 ? { ...line, on: false } : line
      ),
    }
    expect(linesChanged(unticked)).toBe(true)
    const switched = withPreset(unticked, "bonus")
    expect(switched.officeName).toBe("District Medical Office")
    expect(switched.lines.map((l) => l.text)).toEqual(
      presetLines("bonus").map((l) => l.text)
    )
  })

  it("starts over keeping the office, officer and kind of bill", () => {
    const form = filled({ presetId: "bonus", lines: [] })
    const next = startOverCertificate(form, "2027-01-05")
    expect(next.date).toBe("2027-01-05")
    expect(next.officerName).toBe("Dr. A. Kumar")
    expect(next.lines.length).toBe(presetLines("bonus").length)
  })

  it("reads back a saved certificate, filling what is missing", () => {
    const form = toCertificateForm({
      presetId: "no-such-preset",
      officeName: "PHC Peringome",
      lines: [{ text: "Certified that A." }],
    })
    expect(form.presetId).toBe("salary-bill")
    expect(form.officeName).toBe("PHC Peringome")
    expect(form.lines[0]).toMatchObject({ text: "Certified that A.", on: true })
    expect(form.lines[0].id).toBeTruthy()
  })

  it("names its files by the kind of bill and date", () => {
    expect(certificateFileName(filled())).toBe(
      "Bill certificate Monthly salary bill 19.12.2026"
    )
  })

  it("prints what is typed in each blank, and dots for an empty one", () => {
    const [pay, joined] = presetLines("new-employee")
    expect(countBlanks(pay.text)).toBe(6)
    expect(blankLabel(pay, 1)).toBe("From (date)")
    const filledPay = { ...pay, blanks: ["12", " 19.12.2026 ", "31.12.2026"] }
    const text = plainText(statementText(filledPay))
    expect(text).toContain("pay for 12 days from 19.12.2026 to 31.12.2026")
    expect(text).toContain(`Pay Rs. ${emptyBlank} per month`)
    expect(
      statementText(filledPay).filter((p) => typeof p !== "string")
    ).toHaveLength(3)
    expect(
      plainText(statementText({ ...joined, blanks: ["01.12.2026"] }))
    ).toBe(
      "Certified that the incumbent joined duty on 01.12.2026 and the appointment details have been verified and found correct."
    )
  })

  it("counts empty blanks as gaps to fill", () => {
    const form = filled({
      presetId: "new-employee",
      lines: presetLines("new-employee"),
    })
    expect(countMissing(certificateText(form))).toBe(7)
  })

  it("finds blanks typed in the clerk's own statements, not an ellipsis", () => {
    const line = newCertificateLine(
      "Certified that .... and ......... but not..."
    )
    expect(countBlanks(line.text)).toBe(2)
    expect(blankLabel(line, 1)).toBe("Blank 2")
  })

  it("asks before another preset throws away filled blanks", () => {
    const form = filled({
      presetId: "sli-above-50",
      lines: presetLines("sli-above-50"),
    })
    expect(linesChanged(form)).toBe(false)
    const typed = {
      ...form,
      lines: form.lines.map((line) => ({ ...line, blanks: ["Smt. B"] })),
    }
    expect(linesChanged(typed)).toBe(true)
  })

  it("reads back blanks and labels, and older saves without them", () => {
    const form = toCertificateForm({
      lines: [
        {
          id: "a",
          text: "On ......",
          on: true,
          labels: ["Date"],
          blanks: ["1.1.2027"],
        },
        { id: "b", text: "On ......", on: true },
      ],
    })
    expect(form.lines[0].blanks).toEqual(["1.1.2027"])
    expect(form.lines[1]).toMatchObject({ labels: [], blanks: [] })
  })
})
