// A different line each day on the welcome screen.
export const WELCOME_LINES = [
  "Let's get after it.",
  "Time to go to work.",
  "Earn it today.",
  "Stronger every shift.",
  "Your crew is counting on you.",
  "Show up. Put in the work.",
  "No easy days on the line.",
];

export function welcomeLine(today: string | null) {
  if (!today) return WELCOME_LINES[0];
  const [y, m, d] = today.split("-").map(Number);
  const dayNumber = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  return WELCOME_LINES.at(dayNumber % WELCOME_LINES.length) ?? WELCOME_LINES[0];
}
