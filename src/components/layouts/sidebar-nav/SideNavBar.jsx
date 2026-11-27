"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/utils";
import { ROUTES, isActiveRoute } from "@/lib/routes";
import { signOut } from "@/lib/auth";
import { NAV_ITEMS } from "./nav-items";
import "./SideNavBar.css";

// Left navigation column (BEM block: .side-nav). `role` picks the item set from nav-items.js.
// `user` ({ name, avatarUrl, detail }) is shown at the bottom, linking to My Profile. `detail` is the
// line under the name: the staff member's role, or the client's visa type.
//
// How navigating between pages works here:
//   1. User clicks a <Link> (or code calls router.push).
//   2. The URL changes WITHOUT a full page reload.
//   3. Next.js finds the matching app/**/page.js and passes it to the layout
//      as `children` → it renders inside AppShell's <main>.
//   4. This sidebar stays mounted (it's in the layout), but usePathname()
//      returns the new URL, so the active link re-highlights.
export function SideNavBar({ role = "client", user, className }) {
    const pathname = usePathname(); // current URL, e.g. "/client/intake"
    const router = useRouter(); // lets code navigate (push / replace / back)
    const items = NAV_ITEMS[role] ?? [];
    const homeHref = ROUTES[role]?.overview ?? "/";

    // Example 1: navigate from code with router.push.
    // push() adds a history entry, so the browser Back button returns here.
    // Prefer <Link> for plain links (below); use push when navigation happens
    // after code runs, e.g. after saving a form.
    function handleNavigate(href) {
        if (href === pathname) return; // already on this page
        router.push(href);
    }

    // Example 2: navigate after an action with router.replace.
    // replace() (not push) so the Back button can't return to a signed-out page.
    async function handleSignOut() {
        await signOut();
        router.replace(ROUTES.signIn);
        router.refresh(); // drop the signed-in pages Next.js has cached
    }

    return (
        <aside className={cn("side-nav", className)}>
            <div className="side-nav__brand">
                {/* router.push example: logo takes you to this role's Overview */}
                <button
                    type="button"
                    onClick={() => handleNavigate(homeHref)}
                    aria-label="Go to Overview"
                    className="side-nav__logo"
                >
                    <Image
                        src="/logo.svg"
                        alt=""
                        width={118}
                        height={28}
                        priority
                    />
                </button>
                {/* Which kind of account is signed in */}
                <span className="side-nav__account">
                    {role === "staff" ? "Staff account" : "Client account"}
                </span>
            </div>

            <nav aria-label="Main">
                <ul className="side-nav__list">
                    {items.map(({ label, href, icon: Icon }) => {
                        const active = isActiveRoute(pathname, href);
                        return (
                            <li key={href}>
                                {/* Example 3: <Link> — the default way to navigate.
                                    Prefetches the page, works with right-click → new tab. */}
                                <Link
                                    href={href}
                                    aria-current={active ? "page" : undefined}
                                    className={cn(
                                        "side-nav__link",
                                        active && "side-nav__link--active",
                                    )}
                                >
                                    <Icon
                                        aria-hidden
                                        className="side-nav__icon"
                                    />
                                    <span>{label}</span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </nav>

            <hr className="side-nav__divider" />

            <button
                type="button"
                onClick={handleSignOut}
                className="side-nav__link"
            >
                <LogOut aria-hidden className="side-nav__icon" />
                <span>Sign Out</span>
            </button>

            {user && (
                <Link
                    href={ROUTES[role]?.profile ?? "/"}
                    className="side-nav__user"
                    aria-label={`${user.name}: My Profile`}
                >
                    <Avatar src={user.avatarUrl} name={user.name} />
                    <span className="side-nav__user-text">
                        <span className="side-nav__user-name">{user.name}</span>
                        {user.detail && (
                            <span className="side-nav__user-role">
                                {user.detail}
                            </span>
                        )}
                    </span>
                </Link>
            )}
        </aside>
    );
}
