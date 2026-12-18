import { describe, expect, it } from "vitest"

import {
  numberInWords,
  ordinalInWords,
  rupeesInWords,
} from "@/lib/number-words"

describe("numbers in English words", () => {
  it.each([
    [0, "zero"],
    [7, "seven"],
    [15, "fifteen"],
    [40, "forty"],
    [21, "twenty-one"],
    [100, "one hundred"],
    [105, "one hundred five"],
    [1000, "one thousand"],
    [26500, "twenty-six thousand five hundred"],
    [100000, "one lakh"],
    [125340, "one lakh twenty-five thousand three hundred forty"],
    [10000000, "one crore"],
    [
      1234567890,
      "one hundred twenty-three crore forty-five lakh sixty-seven thousand eight hundred ninety",
    ],
  ])("%i is %s", (n, words) => {
    expect(numberInWords(n, "en")).toBe(words)
  })

  it("writes amounts as orders do", () => {
    expect(rupeesInWords(26500, "en")).toBe(
      "Rupees Twenty Six Thousand Five Hundred only"
    )
    expect(rupeesInWords(1, "en")).toBe("Rupees One only")
  })

  it.each([
    [1, "first"],
    [2, "second"],
    [3, "third"],
    [5, "fifth"],
    [8, "eighth"],
    [9, "ninth"],
    [12, "twelfth"],
    [20, "twentieth"],
    [21, "twenty-first"],
    [100, "one hundredth"],
  ])("ordinal %i is %s", (n, words) => {
    expect(ordinalInWords(n, "en")).toBe(words)
  })
})

describe("numbers in Malayalam words", () => {
  it.each([
    [0, "പൂജ്യം"],
    [1, "ഒന്ന്"],
    [10, "പത്ത്"],
    [19, "പത്തൊമ്പത്"],
    [20, "ഇരുപത്"],
    [21, "ഇരുപത്തിയൊന്ന്"],
    [22, "ഇരുപത്തിരണ്ട്"],
    [25, "ഇരുപത്തിയഞ്ച്"],
    [98, "തൊണ്ണൂറ്റിയെട്ട്"],
    [100, "നൂറ്"],
    [150, "നൂറ്റി അമ്പത്"],
    [900, "തൊള്ളായിരം"],
    [1000, "ആയിരം"],
    [1100, "ആയിരത്തി നൂറ്"],
    [3000, "മൂവായിരം"],
    [9000, "ഒമ്പതിനായിരം"],
    [10000, "പതിനായിരം"],
    [15000, "പതിനയ്യായിരം"],
    [21000, "ഇരുപത്തിയൊന്നായിരം"],
    [26500, "ഇരുപത്തിയാറായിരത്തി അഞ്ഞൂറ്"],
    [35700, "മുപ്പത്തിയയ്യായിരത്തി എഴുനൂറ്"],
    [50000, "അമ്പതിനായിരം"],
    [99999, "തൊണ്ണൂറ്റിയൊമ്പതിനായിരത്തി തൊള്ളായിരത്തി തൊണ്ണൂറ്റിയൊമ്പത്"],
    [100000, "ഒരു ലക്ഷം"],
    [125000, "ഒരു ലക്ഷത്തി ഇരുപത്തിയയ്യായിരം"],
    [200000, "രണ്ട് ലക്ഷം"],
    [10000000, "ഒരു കോടി"],
    [10100000, "ഒരു കോടി ഒരു ലക്ഷം"],
  ])("%i is %s", (n, words) => {
    expect(numberInWords(n, "ml")).toBe(words)
  })

  it("writes amounts as orders do", () => {
    expect(rupeesInWords(26500, "ml")).toBe("ഇരുപത്തിയാറായിരത്തി അഞ്ഞൂറ് രൂപ മാത്രം")
    expect(rupeesInWords(1, "ml")).toBe("ഒരു രൂപ മാത്രം")
  })

  it.each([
    [1, "ഒന്നാം"],
    [2, "രണ്ടാം"],
    [3, "മൂന്നാം"],
    [5, "അഞ്ചാം"],
    [9, "ഒമ്പതാം"],
    [10, "പത്താം"],
    [21, "ഇരുപത്തിയൊന്നാം"],
    [1000, "ആയിരാം"],
  ])("ordinal %i is %s", (n, words) => {
    expect(ordinalInWords(n, "ml")).toBe(words)
  })
})

describe("what is not a whole number", () => {
  it("is refused", () => {
    expect(() => numberInWords(-1, "en")).toThrow(RangeError)
    expect(() => numberInWords(1.5, "ml")).toThrow(RangeError)
    expect(() => rupeesInWords(Number.NaN, "en")).toThrow(RangeError)
    expect(() => ordinalInWords(0, "en")).toThrow(RangeError)
  })
})
