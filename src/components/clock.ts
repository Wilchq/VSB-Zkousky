/** Zdroj aktuálního času pro UI (obsluhy událostí, efekty). Logika v lib/ dostává čas parametrem. */
export function currentTime(): number {
  return Date.now();
}
