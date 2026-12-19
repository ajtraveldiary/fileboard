/**
 * Presets of the certificate builder: the certificates a DDO attaches to a
 * bill, one preset per kind of bill. Picking a preset lists its statements;
 * those marked `on` start ticked, the rest are alternatives or occasional
 * lines the clerk ticks when they apply.
 *
 * "......" marks a blank the clerk fills in a box under the statement;
 * `blanks` names those boxes, in order. Years, G.O. and circular numbers are
 * part of the wording, so the clerk edits them in the builder when a new
 * order comes.
 */

export type CertificatePresetGroup =
  "Salary" | "Arrears" | "Allowances and advances" | "Insurance" | "Other bills"

export const certificatePresetGroups: CertificatePresetGroup[] = [
  "Salary",
  "Arrears",
  "Allowances and advances",
  "Insurance",
  "Other bills",
]

export interface CertificateStatement {
  text: string
  /** Ticked when the preset is picked. */
  on: boolean
  /** What each "......" of the text asks for, in order. */
  blanks?: string[]
}

export interface CertificatePreset {
  id: string
  title: string
  group: CertificatePresetGroup
  statements: CertificateStatement[]
}

const on = (text: string, blanks?: string[]): CertificateStatement => ({
  text,
  on: true,
  ...(blanks && { blanks }),
})
const off = (text: string, blanks?: string[]): CertificateStatement => ({
  text,
  on: false,
  ...(blanks && { blanks }),
})

// Lines several bills share.
const notDrawn =
  "Certified that the amount claimed in this bill has not been drawn previously."
const excessRefund =
  "Certified that any excess pay and allowances drawn, if found later, will be refunded."
const undertaking =
  "Certified that the necessary undertaking has been received from the employee vide Circular No. 38/2017/Fin dated 23.05.2017."

/** One bill of the 11th Pay Revision (2019) arrear. */
function payRevisionArrear(
  instalment: "3rd" | "4th",
  employees: "regular" | "retired" | "pf-closed"
): CertificatePreset {
  const order = "G.O.(P) No. 139/2025/(93)/Fin dated 01.11.2025"
  const title = {
    regular: "Regular (PF credited)",
    retired: "Retired (cash)",
    "pf-closed": "PF closed (cash)",
  }[employees]
  const eligibility = {
    regular:
      instalment === "3rd"
        ? "Certified that the 1st and 2nd instalments of the 11th Pay Revision arrear have been credited to the PF accounts of the employees in this bill."
        : null,
    retired: `Certified that the employees included in this bill have retired from service and are eligible to receive the Pay Revision arrear in cash as per ${order}.`,
    "pf-closed": `Certified that the PF accounts of the employees included in this bill were closed before their retirement from service, so they are eligible to receive the Pay Revision arrear in cash as per ${order}.`,
  }[employees]
  return {
    id: `pay-revision-2019-${instalment}-${employees}`,
    title: `PR 2019 arrear, ${instalment} instalment: ${title}`,
    group: "Arrears",
    statements: [
      on(
        `Certified that this bill is prepared for the ${instalment} instalment (25%) of the 11th Pay Revision (2019) arrear, strictly as per the instructions in ${order}.`
      ),
      on(
        "Certified that the employees in this bill were in service during the period 07/2019 to 02/2021."
      ),
      ...(eligibility ? [on(eligibility)] : []),
      ...(instalment === "4th"
        ? [
            on(
              "Certified that the 3rd instalment of the Pay Revision arrear of the employees in this bill has already been drawn and disbursed."
            ),
          ]
        : []),
      on(notDrawn),
      on(excessRefund),
    ],
  }
}

/** Uniform or footwear allowance, claimed once a financial year. */
function yearlyAllowance(id: string, allowance: string): CertificatePreset {
  return {
    id,
    title: allowance,
    group: "Allowances and advances",
    statements: [
      on(
        `Certified that the ${allowance} for the financial year 2026-27 is claimed in this bill.`
      ),
      on(
        `Certified that the ${allowance} for the financial year 2026-27 in the same post has been sanctioned on completion of 12 months from the date of its sanction in the previous financial year.`
      ),
      on(undertaking),
    ],
  }
}

export const certificatePresets: CertificatePreset[] = [
  {
    id: "salary-bill",
    title: "Monthly salary bill",
    group: "Salary",
    statements: [
      on(
        "Certified that the NPS particulars of this bill have been verified and found in accordance with Circular No. 68/2025/Fin dated 03.09.2025."
      ),
      on(
        "Certified that the SLI and GIS particulars of this bill have been verified and found as per the slab."
      ),
      on(
        "Certified that the salary for the previous month of all employees of this office has been claimed."
      ),
      off(
        "Certified that the pay and allowances for the previous month have been claimed and credited to the accounts of the incumbents concerned, and the e-TSB statement of the credit is filed in the office (Circular No. 22/2021 dated 08.12.2021, Directorate of Treasuries)."
      ),
      on("Certified that the statutory deductions have been made."),
      on(
        "Certified that the salary of all employees included in this bill has been credited to their respective e-TSB / bank accounts."
      ),
      on(
        "Certified that the gross and net amount of each claim is shown in the bill and the net amount has been credited to the e-TSB account."
      ),
      on(
        "Certified that no negative amount is claimed in the submitted bills."
      ),
      on(
        "Certified that 1/12th of the calculated annual income tax has been deducted from the salary of every employee liable to pay tax."
      ),
      off(
        "Certified that the eligibility of the claims preferred in this bill has been verified with the relevant rules."
      ),
      off(notDrawn),
      off(
        "Certified that the Festival Allowance / Bonus / Advance of all employees of this office (including retired employees) has been claimed and disbursed to their respective TSB / bank accounts."
      ),
    ],
  },
  {
    id: "new-employee",
    title: "New employee (first salary)",
    group: "Salary",
    statements: [
      on(
        "Certified that the pay for ...... days from ...... to ...... has been claimed as per Article 174 of KTC Volume I: Pay Rs. ...... per month, DA Rs. ...... per month and HRA Rs. ...... per month.",
        [
          "Number of days",
          "From (date)",
          "To (date)",
          "Pay (Rs.)",
          "DA (Rs.)",
          "HRA (Rs.)",
        ]
      ),
      on(
        "Certified that the incumbent joined duty on ...... and the appointment details have been verified and found correct.",
        ["Date of joining"]
      ),
      on(
        "Certified that the Physical Fitness / Health Certificate required under Rule 13 of KSR Part I has been obtained from the competent authority and filed in the office."
      ),
      on(
        "Certified that, as per Circular No. 30/2024/Fin dated 27.05.2024, the Medisep subscription is not deducted from the part salary for the month of joining; it will be deducted as Medisep arrear in the next month's salary."
      ),
    ],
  },
  {
    id: "professional-tax",
    title: "Professional tax",
    group: "Salary",
    statements: [
      on(
        "Certified that the professional tax for the first / second half of the financial year 2026-27 has been deducted from all the employees of this institution."
      ),
      off(
        "Certified that the professional tax for the first / second half of the financial year 2026-27 of all the employees of this institution has been remitted to the local body concerned, and a copy of the payment receipt is attached."
      ),
    ],
  },
  {
    id: "dies-non-strike",
    title: "Dies-non: strike on 12.02.2026",
    group: "Salary",
    statements: [
      on(
        "Certified that no employee in this bill participated in the strike held on 12.02.2026, so no salary deduction on account of dies-non is required under G.O.(P) No. 2/2026/GAD dated 11.02.2026."
      ),
      off(
        "Certified that the dies-non recovery has been made from the salary of the employees who participated in the strike on 12.02.2026, strictly as per G.O.(P) No. 2/2026/GAD dated 11.02.2026."
      ),
    ],
  },
  {
    id: "salary-arrear",
    title: "Salary arrear",
    group: "Arrears",
    statements: [
      on("Certified that no part of this claim has been preferred earlier."),
      on(
        "Certified that the eligibility of the claims preferred in this bill has been verified with the relevant rules."
      ),
      off(excessRefund),
    ],
  },
  {
    id: "higher-grade-arrear",
    title: "Higher grade arrear",
    group: "Arrears",
    statements: [
      on(
        "Certified that the incumbent has been sanctioned the 8 / 15 / 22 / 27 years higher grade with effect from ...... as per Order No. ...... dated ...... of the ......, and the arrear of pay and allowances from ...... to ...... is claimed in this bill.",
        [
          "With effect from (date)",
          "Order No.",
          "Order date",
          "Order issued by",
          "Arrear from (date)",
          "Arrear to (date)",
        ]
      ),
      on(
        "Certified that the pay fixation statement / pay slip is attached to this bill."
      ),
      on(notDrawn),
      on(excessRefund),
    ],
  },
  payRevisionArrear("3rd", "regular"),
  payRevisionArrear("3rd", "retired"),
  payRevisionArrear("3rd", "pf-closed"),
  payRevisionArrear("4th", "regular"),
  payRevisionArrear("4th", "retired"),
  payRevisionArrear("4th", "pf-closed"),
  {
    id: "leave-surrender",
    title: "Earned leave surrender",
    group: "Allowances and advances",
    statements: [
      on(
        "Certified that the employees included in this bill had sufficient earned leave at their credit on the dates of their applications."
      ),
      on(
        "Certified that no earned leave has been surrendered earlier in this financial year and the surrender does not exceed 30 days."
      ),
      on(
        "Certified that the surrender of earned leave of the employees in this bill has been sanctioned strictly as per the conditions in G.O.(P) No. 56/2026/Fin dated 15.03.2026."
      ),
      off(
        "Certified that the surrender of earned leave has been sanctioned as per G.O.(P) No. 36/2025/Fin dated 27.03.2025."
      ),
      on(
        "Certified that the surrender and the debit to the leave account have been entered in the Service Books of the employees concerned, wherever applicable."
      ),
    ],
  },
  yearlyAllowance("uniform-allowance", "Uniform Allowance"),
  yearlyAllowance("footwear-allowance", "Footwear Allowance"),
  {
    id: "bonus",
    title: "Ad hoc bonus",
    group: "Allowances and advances",
    statements: [
      on(
        "Certified that the ad hoc bonus bill has been prepared as per G.O.(P) No. 92/2026/Fin dated 14.08.2026."
      ),
      on(notDrawn),
      on(
        "Certified that the incumbents were in regular Government service on 31.03.2026 and had continuous service of six months or more during 2025-26."
      ),
    ],
  },
  {
    id: "onam-advance",
    title: "Onam advance",
    group: "Allowances and advances",
    statements: [
      on(
        "Certified that the Onam advance bill has been prepared as per G.O.(P) No. 91/2026/Fin dated 14.08.2026."
      ),
      on(
        "Certified that the advance will be recovered in five equal instalments from the salary for October 2026 onwards."
      ),
      on(
        "Certified that the incumbents will continue in service until the advance is repaid."
      ),
    ],
  },
  {
    id: "festival-allowance",
    title: "Special Onam allowance",
    group: "Allowances and advances",
    statements: [
      on(
        "Certified that the Special Onam Allowance bill has been prepared as per G.O.(P) No. 92/2026/Fin dated 14.08.2026."
      ),
      on(notDrawn),
    ],
  },
  {
    id: "gpais",
    title: "GPAIS premium",
    group: "Insurance",
    statements: [
      on(
        "Certified that the annual premium of Rs. 1,000/- (Rupees One Thousand only) towards the Jeevan Raksha Scheme (GPAIS) for 2027 (01.01.2027 to 31.12.2027) has been deducted from the salary of all employees included in this bill, as per G.O.(P) No. 119/2026/Fin dated 17.11.2026."
      ),
      off(
        "Certified that the annual premium of Rs. 1,000/- (Rupees One Thousand only) towards the Jeevan Raksha Scheme (GPAIS) for 2027 (01.01.2027 to 31.12.2027) has been deducted from the salary of all employees included in this bill except incumbent No(s). ......, as per G.O.(P) No. 119/2026/Fin dated 17.11.2026, since they retire from service on ...... and will not be in service on 01.01.2027.",
        ["Incumbent No(s).", "Date of retirement"]
      ),
      off(
        "Certified that the annual premium towards the Jeevan Raksha Scheme (GPAIS) for 2027 has not been deducted from any employee included in this bill, as per G.O.(P) No. 119/2026/Fin dated 17.11.2026, since all of them retire before 01.01.2027 and will not be in service on that date."
      ),
    ],
  },
  {
    id: "sli-additional-policy",
    title: "SLI additional policy (March)",
    group: "Insurance",
    statements: [
      on(
        "Certified that the employees required to take additional State Life Insurance (SLI) policies have taken them, and the monthly premiums of these policies have been deducted from their salary for March 2026."
      ),
    ],
  },
  {
    id: "sli-above-50",
    title: "SLI: incumbent above 50 years",
    group: "Insurance",
    statements: [
      on(
        "Certified that the SLI premium of ...... has not been enhanced since the incumbent is above 50 years of age.",
        ["Name of incumbent"]
      ),
    ],
  },
  {
    id: "gis-above-50",
    title: "GIS: incumbent above 50 years",
    group: "Insurance",
    statements: [
      on(
        "Certified that the above incumbent, having completed 50 years of age, is not eligible to join the Kerala State Employees Group Insurance Scheme (GIS) under Rule 4(3) of G.O.(P) No. 249/2010/Fin dated 21.04.2010."
      ),
    ],
  },
  {
    id: "vow-of-poverty",
    title: "SLI / GIS exemption: Vow of Poverty",
    group: "Insurance",
    statements: [
      on(
        "Certified that Rev. Fr. / Sr. ......, ......, is exempted from subscribing to the Group Insurance Scheme (GIS) and State Life Insurance (SLI) under the Government rules and orders that apply to members of religious congregations who have taken the Vow of Poverty.",
        ["Name", "Designation"]
      ),
      on(
        "Certified that the Vow of Poverty certificate and the supporting documents have been verified and found in order."
      ),
      on(
        "This certificate is produced with the monthly salary bill so that the salary is processed without the above deductions."
      ),
    ],
  },
  {
    id: "bims-bill",
    title: "BIMS bill",
    group: "Other bills",
    statements: [
      on(
        "Certified that I have verified the bank particulars of the beneficiary(ies) claimed in this bill and found them correct, and the amount is transfer credited to the end beneficiary in terms of G.O.(P) No. 147/2017/Fin dated 16.11.2017."
      ),
      on(
        "Certified that the amount in this bill has been transferred to the accounts of the actual beneficiaries and not to any intermediary account, and all the directions in Circular No. 83/2017 dated 24.11.2017 have been observed."
      ),
      on(notDrawn),
    ],
  },
  {
    id: "stock-certificate",
    title: "Stock certificate",
    group: "Other bills",
    statements: [
      on(
        "Certified that the materials supplied are of good quality and conform to the standard specification of the purchase order, and have been taken into the stock registers on ...... (page numbers noted overleaf), except the following: ......",
        ["Date taken into stock", "Items not taken into stock"]
      ),
      on(
        "Certified that the rate and cost have been verified with the approved rates and found correct."
      ),
    ],
  },
  {
    id: "declaration",
    title: "Declaration",
    group: "Other bills",
    statements: [
      on(
        "I hereby certify that all the above stated matters are true and correct to the best of my knowledge and belief."
      ),
    ],
  },
]

/** The preset `id` names, or undefined when there is none. */
export function getCertificatePreset(id: string | undefined) {
  return certificatePresets.find((preset) => preset.id === id)
}
