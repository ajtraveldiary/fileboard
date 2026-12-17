import { Printer } from "lucide-react"

import { A4Page } from "@/components/a4-page"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"

export function PrintCheckPage() {
  return (
    <div>
      <PageHeader
        title="Print check"
        description="Print this page or save it as PDF. Margins: 20 mm top, right and bottom, 30 mm left."
        actions={
          <Button onClick={() => window.print()}>
            <Printer />
            Print
          </Button>
        }
      />

      <A4Page>
        <header className="text-center">
          <p className="font-bold uppercase">Sample Office</p>
          <p>Thiruvananthapuram</p>
          <p className="mt-4 font-bold">PROCEEDINGS OF THE SAMPLE OFFICER</p>
        </header>

        <p className="mt-6">
          This is a sample page. The quick brown fox jumps over the lazy dog.
          0123456789 · ₹ 45,600 · 01/07/2026.
        </p>

        <h2 className="mt-6 text-center font-bold" lang="ml">
          നടപടിക്രമം
        </h2>
        <p className="mt-2" lang="ml">
          ഇത് ഒരു മാതൃകാ പേജാണ്. മലയാളം കൂട്ടക്ഷരങ്ങൾ ശരിയായി കാണുന്നുണ്ടോ എന്ന് പരിശോധിക്കുക:
          ക്ഷ, ന്ത, ന്ദ, ണ്ട, ത്ര, സ്ത്ര, ന്റെ, ൽ, ൾ, ൺ, ർ. വാർഷിക ഇൻക്രിമെന്റ് അനുവദിച്ച്
          ഉത്തരവാകുന്നു.
        </p>

        <table className="doc-table mt-6">
          <thead>
            <tr>
              <th>Sl. No.</th>
              <th>Name / പേര്</th>
              <th>Designation / തസ്തിക</th>
              <th>Pay (₹)</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 30 }, (_, index) => (
              <tr key={index}>
                <td>{index + 1}</td>
                <td>Employee {index + 1}</td>
                <td>Clerk / ക്ലാർക്ക്</td>
                <td>{(35600 + index * 900).toLocaleString("en-IN")}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-12 ml-auto w-1/2 break-inside-avoid text-center">
          <p>Sd/-</p>
          <p className="font-bold">Sample Officer</p>
          <p>Designation</p>
        </div>
      </A4Page>
    </div>
  )
}
