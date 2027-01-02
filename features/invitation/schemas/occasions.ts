export const occasions = {
  wedding: "Wedding",
  engagement: "Engagement",
  birthday: "Birthday",
  anniversary: "Anniversary",
  valentine: "Valentine’s Day",
  "baby-shower": "Baby shower",
} as const;
export type Occasion = keyof typeof occasions;
export function singleName(occasion: Occasion) {
  return occasion === "birthday" || occasion === "baby-shower";
}
