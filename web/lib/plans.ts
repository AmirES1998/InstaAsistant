export const PLANS = [
  { id: "credits-10", title: "شروع", credits: 10, amountToman: 200_000 },
  { id: "credits-20", title: "رشد", credits: 20, amountToman: 350_000 },
  { id: "credits-30", title: "حرفه‌ای", credits: 30, amountToman: 500_000 },
] as const;

export function findPlan(id: string) {
  return PLANS.find((plan) => plan.id === id);
}

export function formatToman(amount: number) {
  return `${new Intl.NumberFormat("fa-IR").format(amount)} تومان`;
}
