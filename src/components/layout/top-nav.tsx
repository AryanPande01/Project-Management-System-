"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { Logo } from "@/components/logo";
import { NAV_ITEMS, type NavItem } from "./nav-items";
import { SearchCommand } from "./search-command";
import { GlobalSearch } from "./global-search";
import { NotificationsBell } from "./notifications-bell";
import { UserMenu } from "./user-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface ShellUser {
  name: string;
  email: string;
  avatarUrl: string | null;
  isDemo: boolean;
}

function isActive(pathname: string, href: string) {
  return href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);
}

/**
 * Top navigation bar. Clean text-only primary nav with a gliding active/hover
 * indicator, a command-palette search, and a right-side drawer below xl.
 */
export function TopNav({ user }: { user: ShellUser }) {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-2 px-4 lg:px-6">
        <Link
          href="/dashboard"
          className="flex shrink-0 items-center rounded-md"
          aria-label="DevHub — dashboard"
        >
          <Logo />
        </Link>

        <NavRail pathname={pathname} />

        <div className="flex-1" />

        <div className="hidden md:block">
          <SearchCommand />
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1">
          <ThemeToggle />
          <NotificationsBell />
          <UserMenu user={user} />

          {/* Drawer trigger (below xl) */}
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="xl:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </Button>
            </DialogTrigger>
            <DialogContent className="left-auto right-0 top-0 h-full w-[82%] max-w-[18rem] translate-x-0 translate-y-0 gap-0 rounded-none border-l p-0 duration-300 data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right sm:rounded-none">
              <DialogTitle className="sr-only">Navigation</DialogTitle>
              <div className="flex h-14 items-center border-b px-5">
                <Logo />
              </div>
              <div className="p-3 md:hidden">
                <GlobalSearch />
              </div>
              <nav className="space-y-1 overflow-y-auto p-3" aria-label="Mobile">
                {NAV_ITEMS.map((item) => (
                  <DrawerNavLink key={item.href} item={item} active={isActive(pathname, item.href)} />
                ))}
              </nav>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </header>
  );
}

/** Text-only primary nav with a pill that glides to the hovered / active tab. */
function NavRail({ pathname }: { pathname: string }) {
  const navRef = React.useRef<HTMLElement>(null);
  const activeHref = NAV_ITEMS.find((i) => isActive(pathname, i.href))?.href ?? null;
  const [ind, setInd] = React.useState<{ left: number; width: number; opacity: number }>({
    left: 0,
    width: 0,
    opacity: 0,
  });

  const moveTo = React.useCallback((href: string | null) => {
    const nav = navRef.current;
    if (!nav) return;
    const el = href
      ? nav.querySelector<HTMLElement>(`[data-nav="${CSS.escape(href)}"]`)
      : null;
    if (!el) {
      setInd((s) => ({ ...s, opacity: 0 }));
      return;
    }
    const navBox = nav.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    setInd({ left: box.left - navBox.left, width: box.width, opacity: 1 });
  }, []);

  React.useLayoutEffect(() => {
    moveTo(activeHref);
  }, [activeHref, moveTo]);

  React.useEffect(() => {
    const onResize = () => moveTo(activeHref);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [activeHref, moveTo]);

  return (
    <nav
      ref={navRef}
      aria-label="Primary"
      onMouseLeave={() => moveTo(activeHref)}
      className="relative ml-2 hidden items-center xl:flex"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 z-0 h-8 -translate-y-1/2 rounded-lg bg-primary/15 transition-[left,width,opacity] duration-300 ease-out motion-reduce:transition-none"
        style={{ left: ind.left, width: ind.width, opacity: ind.opacity }}
      />
      {NAV_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            data-nav={item.href}
            onMouseEnter={() => moveTo(item.href)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative z-10 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
              active ? "text-primary" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function DrawerNavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
        active
          ? "bg-primary/15 text-primary"
          : "text-muted-foreground hover:bg-accent hover:text-foreground",
      )}
    >
      <item.icon className="h-4 w-4 shrink-0" />
      <span>{item.label}</span>
    </Link>
  );
}
