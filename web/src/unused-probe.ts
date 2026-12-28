/** A probe: one unused parameter, one unused local, and one parameter kept by its underscore. */
export function probe(kept: number, _positional: number, dropped: number): number {
  const left = 1;
  return kept;
}
