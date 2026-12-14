
"use client";

import { useState } from "react";
import { Menu, Search, Bell, LogOut } from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { logout } from "@/app/auth/actions";

export function DashboardShell({
  children,
  userEmail
}: {
  children: React.ReactNode;
  userEmail: string;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="app-shell">
      <AppSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="main-area">
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={20} />
          </button>

          <div className="topbar-search">
            <Search size={17} />
            <span>Search workspace...</span>
            <kbd>⌘ K</kbd>
          </div>

          <div className="topbar-actions">
            <div className="system-status">
              <span />
              System online
            </div>

            <ThemeToggle />

            <button
              className="icon-button"
              aria-label="Notifications"
              type="button"
            >
              <Bell size={18} />
            </button>

            <div
              className="avatar"
              title={userEmail}
            >
              {userEmail.charAt(0).toUpperCase()}
            </div>

            <form action={logout}>
              <button
                className="icon-button"
                type="submit"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut size={18} />
              </button>
            </form>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
