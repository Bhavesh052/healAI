"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import BrandMark from "@/components/brand/BrandMark";
import { CloseIcon, MenuIcon } from "@/components/Icons";

const NAV_LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#safety", label: "Safety" },
  { href: "#privacy", label: "Privacy" },
  { href: "#faq", label: "Questions" },
];

export default function SiteHeader() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth > 960) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  return (
    <header className="siteHeader">
      <div className="shell headerBar">
        <Link href="/" className="wordmark" aria-label="HealAI home">
          <BrandMark className="wordmarkMark" />
          <span className="wordmarkText">
            HealAI<span className="wordmarkDot" aria-hidden="true">.</span>
          </span>
        </Link>

        <nav className="desktopNav" aria-label="Primary">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>

        <div className="headerActions">
          <Link href="/session" className="btn btnAccent headerCta">
            Start a voice session
          </Link>
          <button
            type="button"
            className="iconButton menuButton"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>

      <div
        id="mobile-menu"
        className={`mobilePanel${open ? " is-open" : ""}`}
        hidden={!open}
      >
        <div className="shell mobilePanelInner">
          <nav aria-label="Mobile">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
              >
                {link.label}
              </a>
            ))}
          </nav>
          <Link
            href="/session"
            className="btn btnAccent mobileCta"
            onClick={() => setOpen(false)}
          >
            Start a voice session
          </Link>
        </div>
      </div>
    </header>
  );
}
