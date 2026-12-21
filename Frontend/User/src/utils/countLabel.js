/** "1 player", "12 players"; a missing count reads as 0. */
export function countLabel(count, word) {
  const n = Number(count) || 0;
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}
