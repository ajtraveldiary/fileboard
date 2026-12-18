import type { DocumentLanguage } from "@/lib/db"

/**
 * Whole numbers in words, in the Indian system (thousand, lakh, crore), in
 * English and Malayalam: for amounts ("Rupees … only") and ordinals in
 * orders.
 */

function checkWhole(n: number) {
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new RangeError(`Not a whole number: ${n}`)
  }
}

// ---------------------------------------------------------------------------
// English.

const onesEn = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
]

const tensEn = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
]

function belowHundredEn(n: number) {
  if (n < 20) return onesEn[n]
  const unit = n % 10
  return unit ? `${tensEn[Math.floor(n / 10)]}-${onesEn[unit]}` : tensEn[n / 10]
}

function wordsEn(n: number): string {
  if (n < 100) return belowHundredEn(n)
  const crore = Math.floor(n / 1e7)
  const lakh = Math.floor((n % 1e7) / 1e5)
  const thousand = Math.floor((n % 1e5) / 1e3)
  const hundred = Math.floor((n % 1e3) / 100)
  const rest = n % 100
  const parts: string[] = []
  if (crore) parts.push(`${wordsEn(crore)} crore`)
  if (lakh) parts.push(`${belowHundredEn(lakh)} lakh`)
  if (thousand) parts.push(`${belowHundredEn(thousand)} thousand`)
  if (hundred) parts.push(`${onesEn[hundred]} hundred`)
  if (rest) parts.push(belowHundredEn(rest))
  return parts.join(" ")
}

const irregularOrdinalsEn: Record<string, string> = {
  one: "first",
  two: "second",
  three: "third",
  five: "fifth",
  eight: "eighth",
  nine: "ninth",
  twelve: "twelfth",
}

function ordinalEn(words: string) {
  return words.replace(/[a-z]+$/, (last) => {
    if (irregularOrdinalsEn[last]) return irregularOrdinalsEn[last]
    if (last.endsWith("y")) return `${last.slice(0, -1)}ieth`
    return `${last}th`
  })
}

/** "twenty-six thousand" → "Twenty Six Thousand", as amounts are written. */
function titleCase(words: string) {
  return words
    .split(/[ -]/)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ")
}

// ---------------------------------------------------------------------------
// Malayalam.

const onesMl = [
  "പൂജ്യം",
  "ഒന്ന്",
  "രണ്ട്",
  "മൂന്ന്",
  "നാല്",
  "അഞ്ച്",
  "ആറ്",
  "ഏഴ്",
  "എട്ട്",
  "ഒമ്പത്",
  "പത്ത്",
  "പതിനൊന്ന്",
  "പന്ത്രണ്ട്",
  "പതിമൂന്ന്",
  "പതിനാല്",
  "പതിനഞ്ച്",
  "പതിനാറ്",
  "പതിനേഴ്",
  "പതിനെട്ട്",
  "പത്തൊമ്പത്",
]

const tensMl = [
  "",
  "",
  "ഇരുപത്",
  "മുപ്പത്",
  "നാൽപ്പത്",
  "അമ്പത്",
  "അറുപത്",
  "എഴുപത്",
  "എൺപത്",
  "തൊണ്ണൂറ്",
]

/** Tens as they join the unit after them: ഇരുപത്തി + ഒന്ന്. */
const tensJoinMl = [
  "",
  "",
  "ഇരുപത്തി",
  "മുപ്പത്തി",
  "നാൽപ്പത്തി",
  "അമ്പത്തി",
  "അറുപത്തി",
  "എഴുപത്തി",
  "എൺപത്തി",
  "തൊണ്ണൂറ്റി",
]

const hundredsMl = [
  "",
  "നൂറ്",
  "ഇരുനൂറ്",
  "മുന്നൂറ്",
  "നാനൂറ്",
  "അഞ്ഞൂറ്",
  "അറുനൂറ്",
  "എഴുനൂറ്",
  "എണ്ണൂറ്",
  "തൊള്ളായിരം",
]

/** 1 to 9 thousand; 1 is ഒന്നായിരം only after tens (ഇരുപത്തിയൊന്നായിരം). */
const unitThousandsMl = [
  "",
  "ഒന്നായിരം",
  "രണ്ടായിരം",
  "മൂവായിരം",
  "നാലായിരം",
  "അയ്യായിരം",
  "ആറായിരം",
  "ഏഴായിരം",
  "എണ്ണായിരം",
  "ഒമ്പതിനായിരം",
]

const teenThousandsMl = [
  "പതിനായിരം",
  "പതിനൊന്നായിരം",
  "പന്ത്രണ്ടായിരം",
  "പതിമൂവായിരം",
  "പതിനാലായിരം",
  "പതിനയ്യായിരം",
  "പതിനാറായിരം",
  "പതിനേഴായിരം",
  "പതിനെണ്ണായിരം",
  "പത്തൊമ്പതിനായിരം",
]

const tenThousandsMl = [
  "",
  "",
  "ഇരുപതിനായിരം",
  "മുപ്പതിനായിരം",
  "നാൽപ്പതിനായിരം",
  "അമ്പതിനായിരം",
  "അറുപതിനായിരം",
  "എഴുപതിനായിരം",
  "എൺപതിനായിരം",
  "തൊണ്ണൂറായിരം",
]

/** Vowel letters and what they become after "ി": ഇരുപത്തി + ഒന്ന് → …യൊന്ന്. */
const glideMl: Record<string, string> = {
  അ: "യ",
  ആ: "യാ",
  ഇ: "യി",
  ഈ: "യീ",
  ഉ: "യു",
  എ: "യെ",
  ഏ: "യേ",
  ഒ: "യൊ",
  ഓ: "യോ",
}

function afterTensMl(tens: number, unitWord: string) {
  const glide = glideMl[unitWord[0]]
  return tensJoinMl[tens] + (glide ? glide + unitWord.slice(1) : unitWord)
}

function belowHundredMl(n: number) {
  if (n < 20) return onesMl[n]
  const tens = Math.floor(n / 10)
  const unit = n % 10
  return unit ? afterTensMl(tens, onesMl[unit]) : tensMl[tens]
}

function thousandsMl(n: number) {
  if (n === 1) return "ആയിരം"
  if (n < 10) return unitThousandsMl[n]
  if (n < 20) return teenThousandsMl[n - 10]
  const tens = Math.floor(n / 10)
  const unit = n % 10
  return unit ? afterTensMl(tens, unitThousandsMl[unit]) : tenThousandsMl[tens]
}

/** A part as it joins the next: ആയിരം → ആയിരത്തി, നൂറ് → നൂറ്റി. */
function joinFormMl(word: string) {
  if (word.endsWith("ം")) return `${word.slice(0, -1)}ത്തി`
  if (word.endsWith("റ്")) return `${word}റി`
  return word
}

/** "ഒരു" before lakh and crore, the number's word otherwise. */
function countMl(n: number) {
  return n === 1 ? "ഒരു" : wordsMl(n)
}

function wordsMl(n: number): string {
  if (n < 100) return belowHundredMl(n)
  const crore = Math.floor(n / 1e7)
  const lakh = Math.floor((n % 1e7) / 1e5)
  const thousand = Math.floor((n % 1e5) / 1e3)
  const hundred = Math.floor((n % 1e3) / 100)
  const rest = n % 100
  const parts: string[] = []
  if (crore) parts.push(`${countMl(crore)} കോടി`)
  if (lakh) parts.push(`${countMl(lakh)} ലക്ഷം`)
  if (thousand) parts.push(thousandsMl(thousand))
  if (hundred) parts.push(hundredsMl[hundred])
  if (rest) parts.push(belowHundredMl(rest))
  return parts
    .map((part, index) => (index < parts.length - 1 ? joinFormMl(part) : part))
    .join(" ")
}

/**
 * Cardinal to ordinal: ഒന്ന് → ഒന്നാം, ആയിരം → ആയിരാം. Written in words,
 * since "1-ാം" puts the vowel sign after a hyphen and prints a dotted circle.
 */
function ordinalMl(words: string) {
  if (words.endsWith("്") || words.endsWith("ം")) {
    return `${words.slice(0, -1)}ാം`
  }
  return `${words}യാം`
}

// ---------------------------------------------------------------------------

/**
 * A whole number in words: 26500 → "twenty-six thousand five hundred" /
 * "ഇരുപത്തിയാറായിരത്തി അഞ്ഞൂറ്".
 */
export function numberInWords(n: number, language: DocumentLanguage) {
  checkWhole(n)
  return language === "en" ? wordsEn(n) : wordsMl(n)
}

/** 1 → "first" / "ഒന്നാം", as in "first stagnation increment". */
export function ordinalInWords(n: number, language: DocumentLanguage) {
  checkWhole(n)
  if (n === 0) throw new RangeError("There is no zeroth.")
  return language === "en" ? ordinalEn(wordsEn(n)) : ordinalMl(wordsMl(n))
}

/**
 * An amount in whole rupees as orders write it after the figure:
 * "Rupees Twenty Six Thousand Five Hundred only" /
 * "ഇരുപത്തിയാറായിരത്തി അഞ്ഞൂറ് രൂപ മാത്രം".
 */
export function rupeesInWords(amount: number, language: DocumentLanguage) {
  checkWhole(amount)
  if (language === "en") return `Rupees ${titleCase(wordsEn(amount))} only`
  return `${amount === 1 ? "ഒരു" : wordsMl(amount)} രൂപ മാത്രം`
}
