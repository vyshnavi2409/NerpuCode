export const REVIEW_DAYS = [1, 3, 7];

export type ReviewSchedule = { id: string; due: string; stage: number; answerIndex: number };

export function dayStr(offset = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

// The caller holds the answered item until Next is pressed; its future
// schedule is updated immediately so progress survives a refresh.
export function rescheduleReview<T extends ReviewSchedule>(items: T[], answered: T, index: number, dateForOffset = dayStr): T[] {
  return items.flatMap((item) => {
    if (item.id !== answered.id) return [item];
    if (index !== answered.answerIndex) return [{ ...item, stage: 0, due: dateForOffset(1) }];
    const nextStage = item.stage + 1;
    if (nextStage >= REVIEW_DAYS.length) return [];
    return [{ ...item, stage: nextStage, due: dateForOffset(REVIEW_DAYS[nextStage]) }];
  });
}
