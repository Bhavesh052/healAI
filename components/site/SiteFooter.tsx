import Link from "next/link";
import BrandMark from "@/components/brand/BrandMark";

const FOOTER_LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#safety", label: "Safety" },
  { href: "#privacy", label: "Privacy" },
  { href: "#faq", label: "Questions" },
  { href: "/session", label: "Start a session" },
];

export default function SiteFooter() {
  return (
    <footer className="siteFooter">
      <div className="shell footerTop">
        <Link href="/" className="wordmark wordmark--footer" aria-label="HealAI home">
          <BrandMark className="wordmarkMark" />
          <span className="wordmarkText">
            HealAI<span className="wordmarkDot" aria-hidden="true">.</span>
          </span>
        </Link>
        <nav className="footerNav" aria-label="Footer">
          {FOOTER_LINKS.map((link) =>
            link.href.startsWith("#") ? (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ) : (
              <Link key={link.href} href={link.href}>
                {link.label}
              </Link>
            ),
          )}
        </nav>
      </div>
      <div className="shell footerBottom">
        <p>
          HealAI is an AI emotional-support companion, not a licensed therapist,
          doctor, or emergency service. If you are in immediate danger, call
          your local emergency number.
        </p>
        <p className="footerMeta">© 2026 HealAI · v1</p>
      </div>
    </footer>
  );
}
