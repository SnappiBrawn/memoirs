export const QUOTE_ARRAY = [
  "A gentle stream in my heart's river.",
  'For my beau.',
  "You and I, we're melody.",
  'I promise you a forever, through time, through space.',
  'Smile. To toss around the oceans like the moon.',
  'Cherish these forever',
  'Two droplets, said hi to each other.',
];

export function shuffleItems<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
