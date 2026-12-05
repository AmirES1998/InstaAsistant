export function Brand({ href = "/" }: { href?: string }) {
  return <a className="brand" href={href} aria-label="InstaAssistant، خانه"><span className="brand-mark" aria-hidden="true">✳</span><span dir="ltr">Insta<span className="brand-accent">Assistant</span><small>دستیار کشف و تحلیل ریلز</small></span></a>;
}
