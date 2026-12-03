/** Index of the first milestone that has not started yet (ISO date-times in page order), or -1 once all have. */
export function nextMilestone(ats: readonly string[], nowMs: number): number {
  return ats.findIndex((at) => Date.parse(at) > nowMs);
}
