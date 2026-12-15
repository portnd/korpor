/** The index of the next item after `at` that matches, going round to the start. `at` itself comes last. */
export function nextMatch<T>(list: readonly T[], at: number, wanted: (x: T) => boolean): number | undefined {
  return list.map((_, i) => (at + 1 + i) % list.length).find((i) => { const x = list[i]; return x !== undefined && wanted(x); });
}
