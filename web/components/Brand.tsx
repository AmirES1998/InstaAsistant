import { Icon } from "./Icon.tsx";

export function Brand({ href = "/" }: { href?: string }) {
  return <a className="brand" href={href} aria-label="InstaAssistant، خانه"><span className="brand-mark"><Icon name="aperture" size={28} /></span><span dir="ltr">Insta<span className="brand-accent">Assistant</span><small>استودیوی کشف ترند</small></span></a>;
}
