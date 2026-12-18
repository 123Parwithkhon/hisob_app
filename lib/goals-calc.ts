import { today } from "@/lib/data/store";
import type { Goal, GoalContribution } from "@/lib/types";

export interface GoalForecast {
  percent: number; // 0..100
  remaining: number;
  monthlyPace: number | null; // средний взнос в месяц
  monthsLeft: number | null;
  etaDate: string | null;
  neededPerMonth: number | null; // чтобы успеть к желаемой дате
}

const DAY = 86_400_000;

const toTime = (iso: string): number => new Date(`${iso}T00:00:00`).getTime();

export function calcGoal(
  goal: Goal,
  contributions: GoalContribution[],
  asOf: string = today()
): GoalForecast {
  const mine = contributions.filter((c) => c.goal_id === goal.id);
  const remaining = Math.max(0, goal.target_amount - goal.current_amount);
  const percent = Math.min(
    100,
    Math.round((goal.current_amount / goal.target_amount) * 100)
  );

  let monthlyPace: number | null = null;
  if (mine.length > 0) {
    const first = mine.reduce(
      (min, c) => (c.contribution_date < min ? c.contribution_date : min),
      mine[0].contribution_date
    );
    const days = Math.max(30, Math.round((toTime(asOf) - toTime(first)) / DAY));
    const total = mine.reduce((s, c) => s + c.amount, 0);
    monthlyPace = (total / days) * 30;
  }

  let monthsLeft: number | null = null;
  let etaDate: string | null = null;
  if (remaining === 0) {
    monthsLeft = 0;
  } else if (monthlyPace && monthlyPace > 0) {
    monthsLeft = remaining / monthlyPace;
    const eta = new Date(toTime(asOf) + monthsLeft * 30 * DAY);
    etaDate = eta.toLocaleDateString("sv-SE");
  }

  let neededPerMonth: number | null = null;
  if (goal.target_date && remaining > 0) {
    const daysLeft = Math.round((toTime(goal.target_date) - toTime(asOf)) / DAY);
    if (daysLeft > 0) neededPerMonth = (remaining / daysLeft) * 30;
  }

  return { percent, remaining, monthlyPace, monthsLeft, etaDate, neededPerMonth };
}

export function forecastText(f: GoalForecast): string {
  if (f.remaining === 0) return "Цель достигнута!";
  if (f.monthsLeft === null) return "Сделай первый взнос, и появится прогноз";
  if (f.monthsLeft < 1) return "При таком темпе достигнешь меньше чем за месяц";
  return `При таком темпе достигнешь через ${Math.ceil(f.monthsLeft)} мес.`;
}