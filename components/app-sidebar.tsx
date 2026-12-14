
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Bot,
  Clapperboard,
  CloudDownload,
  FolderOpen,
  LayoutDashboard,
  Settings,
  Upload,
  X
} from "lucide-react";

const sections = [
  {
    label: "WORKSPACE",
    items: [
      { name: "Overview", href: "/overview", icon: LayoutDashboard },
      { name: "Movie Search", href: "/movies", icon: Clapperboard },
      { name: "Movie Library", href: "/library", icon: FolderOpen },
      { name: "Downloads", href: "/downloads", icon: CloudDownload },
      { name: "Uploads", href: "/uploads", icon: Upload }
    ]
  },
  {
    label: "CONTROL CENTER",
    items: [
      { name: "WhatsApp Bot", href: "/bot", icon: Bot },
      { name: "System Monitor", href: "/monitor", icon: Activity },
      { name: "Settings", href: "/settings", icon: Settings }
    ]
  }
];

export function AppSidebar({
  open,
  onClose
}: {
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();

  return (
    <>
      {open && (
        <button
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={onClose}
        />
      )}

      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">J</div>
          <div>
            <strong>J.A.R.V.I.S.</strong>
            <span>MOVIE CENTER</span>
          </div>
          <button
            className="mobile-close"
            onClick={onClose}
            aria-label="Close menu"
          >
            <X size={19} />
          </button>
        </div>

        <div className="workspace-label">
          PERSONAL WORKSPACE
        </div>

        {sections.map((section) => (
          <div className="nav-section" key={section.label}>
            <div className="nav-heading">{section.label}</div>

            {section.items.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  className={`nav-link ${active ? "active" : ""}`}
                >
                  <Icon size={18} strokeWidth={1.8} />
                  <span>{item.name}</span>
                  {active && <span className="active-dot" />}
                </Link>
              );
            })}
          </div>
        ))}

        <div className="sidebar-bottom">
          <div className="online-indicator">
            <span />
            Workspace ready
          </div>
          <small>J.A.R.V.I.S. Movie Center</small>
          <small>Version 1.0.0</small>
        </div>
      </aside>
    </>
  );
}
