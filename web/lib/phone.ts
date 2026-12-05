const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

export function normalizeIranMobile(input: string): string | null {
  const latin = input.replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)));
  let digits = latin.replace(/\D/g, "");
  if (digits.startsWith("0098")) digits = digits.slice(4);
  else if (digits.startsWith("98")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = digits.slice(1);
  if (!/^9\d{9}$/.test(digits)) return null;
  return `+98${digits}`;
}

export function formatPhone(e164: string): string {
  const local = e164.replace("+98", "0");
  return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
}

export function cleanTopic(input: string): string | null {
  const topic = input.replace(/\s+/g, " ").trim();
  if (topic.length < 3 || topic.length > 120) return null;
  return topic;
}
