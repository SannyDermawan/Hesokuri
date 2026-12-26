// What Create wallet says around its steps.
const CAPTIONS = [
  "If someone forces you, this is the balance they see.",
  "“Now the 5 words!” It opens the same balance again.",
  "Only the secret words open the savings.",
  "Two sets of 5 words, one box.",
  "Nobody can skip the wait. Not a robber, not you, not us.",
  "With your 5 secret words, the sheet works at once.",
  "Only you can open this wallet. We cannot reset it.",
];
const SKIPPED: Record<number, string> = { 3: "Forgot your PIN? These 5 words open the same balance.", 5: "If your phone is taken, this sheet stops it." };
/** `skip`: without the 5 secret words there is no second set to speak of. */
export const captionOf = (step: number, skip: boolean) => (skip && SKIPPED[step]) || CAPTIONS[step];
export const practiceSays = (skip: boolean) => skip ? "You can type these instead of your PIN, so make sure your paper is right."
  : "Both are typed in the same box later and open different balances, so make sure you know which is which.";
