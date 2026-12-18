/**
 * Malayalam word endings an order needs: "of the officer" (മെഡിക്കൽ
 * ഓഫീസറുടെ), "in the office" (… കേന്ദ്രത്തിലെ), and English letters read
 * out (CHCP → സി.എച്ച്.സി.പി).
 *
 * The endings follow the last letter of the last word: they cover the
 * designations and office names in use, and the clerk can still change the
 * text by hand.
 */

/** Endings by the last letter: [letter, letters it is replaced by]. */
type Endings = [string, string][]

const genitive: Endings = [
  ["ർ", "റുടെ"],
  ["ൾ", "ളുടെ"],
  ["ൽ", "ലിന്റെ"],
  ["ൻ", "ന്റെ"],
  ["ൺ", "ണിന്റെ"],
  ["ം", "ത്തിന്റെ"],
  ["്", "ിന്റെ"],
]

const locative: Endings = [
  ["ർ", "റിലെ"],
  ["ൾ", "ളിലെ"],
  ["ൽ", "ലിലെ"],
  ["ൻ", "നിലെ"],
  ["ൺ", "ണിലെ"],
  ["ം", "ത്തിലെ"],
  ["്", "ിലെ"],
]

/**
 * `text` with its last word given an ending. A closing note in brackets
 * stays after the word: "ജില്ലാ മെഡിക്കൽ ഓഫീസർ (ആരോഗ്യം)" →
 * "ജില്ലാ മെഡിക്കൽ ഓഫീസറുടെ (ആരോഗ്യം)".
 */
function inflect(text: string, endings: Endings, otherwise: string) {
  const trimmed = text.trim()
  if (!trimmed) return ""
  const note = /\s*\([^()]*\)$/.exec(trimmed)
  const word = note ? trimmed.slice(0, note.index) : trimmed
  const after = note ? note[0] : ""
  const ending = endings.find(([letter]) => word.endsWith(letter))
  const inflected = ending
    ? word.slice(0, -ending[0].length) + ending[1]
    : word + otherwise
  return inflected + after
}

/** "Of": മെഡിക്കൽ ഓഫീസർ → മെഡിക്കൽ ഓഫീസറുടെ. */
export function genitiveMl(text: string) {
  return inflect(text, genitive, "യുടെ")
}

/** "In" (of a place): സാമൂഹികാരോഗ്യ കേന്ദ്രം → സാമൂഹികാരോഗ്യ കേന്ദ്രത്തിലെ. */
export function locativeMl(text: string) {
  return inflect(text, locative, "യിലെ")
}

const letterNames: Record<string, string> = {
  A: "എ",
  B: "ബി",
  C: "സി",
  D: "ഡി",
  E: "ഇ",
  F: "എഫ്",
  G: "ജി",
  H: "എച്ച്",
  I: "ഐ",
  J: "ജെ",
  K: "കെ",
  L: "എൽ",
  M: "എം",
  N: "എൻ",
  O: "ഒ",
  P: "പി",
  Q: "ക്യു",
  R: "ആർ",
  S: "എസ്",
  T: "ടി",
  U: "യു",
  V: "വി",
  W: "ഡബ്ല്യു",
  X: "എക്സ്",
  Y: "വൈ",
  Z: "ഇസഡ്",
}

/**
 * Capital letters as they are read out in Malayalam: CHCP →
 * സി.എച്ച്.സി.പി. Anything but capital letters stays as it is.
 */
export function lettersMl(text: string) {
  const trimmed = text.trim()
  if (!/^[A-Z]+$/.test(trimmed)) return trimmed
  return [...trimmed].map((letter) => letterNames[letter]).join(".")
}
