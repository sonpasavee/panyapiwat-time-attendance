export const CHECK_OUT_MOOD_OPTIONS = [
  { value: "GOOD", label: "ดี", emoji: "😊" },
  { value: "NEUTRAL", label: "เฉย ๆ", emoji: "😐" },
  { value: "NOT_GOOD", label: "ไม่ค่อยดี", emoji: "☹️" },
] as const;

export type CheckOutMoodValue = (typeof CHECK_OUT_MOOD_OPTIONS)[number]["value"];

export function getCheckOutMoodOption(value: string | null | undefined) {
  return CHECK_OUT_MOOD_OPTIONS.find((option) => option.value === value);
}
