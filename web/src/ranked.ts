/**
 * The places of `offer`, as pairs of start and end, that hold the text typed after the opening quote of `typed`: one pair
 * where the text stands in one piece, else one for each letter. Letter case is ignored. Null if `offer` has no opening
 * quote or does not hold the letters in their order.
 */
export function spans(offer: string, typed: string): number[] | null {
  if (!offer.startsWith('"')) return null;
  const name = offer.toLowerCase();
  const word = typed.slice(1).toLowerCase();
  if (!word) return [];
  const whole = name.indexOf(word, 1);
  if (whole > 0) return [whole, whole + word.length];
  const places: number[] = [];
  let next = 1;
  for (const letter of word) {
    const at = name.indexOf(letter, next);
    if (at < 0) return null;
    next = at + letter.length;
    places.push(at, next);
  }
  return places;
}

/**
 * The `offers` that hold the text typed after a quote: first those that start with it, then those that hold it in one
 * piece further in, then those that hold its letters apart. Each group stands in alphabetical order.
 */
export function ranked<T extends { label: string }>(offers: T[], typed: string): T[] {
  const group = (places: number[]) => (places.length > 2 ? 2 : places[0] > 1 ? 1 : 0);
  return offers
    .flatMap((offer) => {
      const places = spans(offer.label, typed);
      return places ? [{ offer, group: group(places) }] : [];
    })
    .sort((a, b) => a.group - b.group || a.offer.label.localeCompare(b.offer.label))
    .map(({ offer }) => offer);
}
