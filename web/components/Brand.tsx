import { BRAND_NAME } from "@/lib/brand.ts";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <a className="brand" href={href} aria-label={BRAND_NAME}>
      <span className="brand-mark" aria-hidden="true" />
      <span>{BRAND_NAME}<small>کشف و تحلیل ریلز</small></span>
    </a>
  );
}
