import { describe, expect, it } from "vitest"

import { genitiveMl, lettersMl, locativeMl } from "@/lib/malayalam"

describe("genitiveMl", () => {
  it.each([
    ["മെഡിക്കൽ ഓഫീസർ", "മെഡിക്കൽ ഓഫീസറുടെ"],
    ["സൂപ്രണ്ട്", "സൂപ്രണ്ടിന്റെ"],
    ["അസിസ്റ്റന്റ് സർജൻ", "അസിസ്റ്റന്റ് സർജന്റെ"],
    ["സെക്രട്ടറി", "സെക്രട്ടറിയുടെ"],
    ["ജില്ലാ മെഡിക്കൽ ഓഫീസർ (ആരോഗ്യം)", "ജില്ലാ മെഡിക്കൽ ഓഫീസറുടെ (ആരോഗ്യം)"],
    ["", ""],
  ])("%s → %s", (word, expected) => {
    expect(genitiveMl(word)).toBe(expected)
  })
})

describe("locativeMl", () => {
  it.each([
    ["പള്ളിക്കൽ സാമൂഹികാരോഗ്യ കേന്ദ്രം", "പള്ളിക്കൽ സാമൂഹികാരോഗ്യ കേന്ദ്രത്തിലെ"],
    ["താലൂക്ക് ആശുപത്രി", "താലൂക്ക് ആശുപത്രിയിലെ"],
    ["ജനറൽ ഹോസ്പിറ്റൽ", "ജനറൽ ഹോസ്പിറ്റലിലെ"],
    ["ജില്ലാ മെഡിക്കൽ ഓഫീസ്", "ജില്ലാ മെഡിക്കൽ ഓഫീസിലെ"],
  ])("%s → %s", (word, expected) => {
    expect(locativeMl(word)).toBe(expected)
  })
})

describe("lettersMl", () => {
  it("reads capital letters out", () => {
    expect(lettersMl("CHCP")).toBe("സി.എച്ച്.സി.പി")
  })

  it("leaves anything else as it is", () => {
    expect(lettersMl("A1")).toBe("A1")
  })
})
