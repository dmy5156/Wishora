"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DashIcon } from "./icons";
const pages = [
  ["/dashboard", "Overview", "grid"],
  ["/dashboard/projects", "Invitations", "mail"],
  ["/dashboard/drafts", "Drafts", "file"],
  ["/dashboard/media", "Media", "cloud"],
  ["/dashboard/settings", "Settings", "user"],
] as const;

export function Navigation({
  email,
  children,
}: {
  email?: string;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(e: Event) {
      if (!panel.current?.contains(e.target as Node)) setOpen(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <>
      <aside className="dash-side">
        <Link className="brand" href="/">
          <svg
            width="34"
            height="32"
            viewBox="0 0 40 36"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
            fill="none"
            aria-hidden
          >
            <path d="M3 13 20 2l17 11v19H3zM3 13l17 12 17-12M3 32l12-10m22 10L25 22" />
            <path d="M20 20c-14-9-3-13 0-8 3-5 14-1 0 8" fill="currentColor" />
          </svg>
          Wishora
        </Link>
        <nav aria-label="Dashboard">
          {pages.map(([href, label, icon]) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? "page" : undefined}
            >
              <DashIcon name={icon} />
              {label}
            </Link>
          ))}
        </nav>
        <Link className="dash-local" href="/studio">
          <DashIcon name="pen" />
          Local Studio <DashIcon name="arrow" />
        </Link>
      </aside>
      <div className="dash-bar">
        <span>
          Workspace <span aria-hidden>/</span>{" "}
          <strong>{pages.find(([href]) => href === path)?.[1]}</strong>
        </span>
        <div ref={panel} className="dash-account">
          <button
            ref={toggle}
            aria-label="Account menu"
            aria-expanded={open}
            aria-controls="account-options"
            onClick={() => setOpen(!open)}
          >
            <span>{email?.[0]?.toUpperCase() || <DashIcon name="user" />}</span>
            <b>{email}</b>
            <DashIcon name="down" />
          </button>
          <div id="account-options" hidden={!open}>
            <p>Signed in as {email}</p>
            <Link href="/dashboard/settings" onClick={() => setOpen(false)}>
              Account settings
            </Link>
            <Link href="/studio" onClick={() => setOpen(false)}>
              Local Studio
            </Link>
            {children}
          </div>
        </div>
      </div>
    </>
  );
}
