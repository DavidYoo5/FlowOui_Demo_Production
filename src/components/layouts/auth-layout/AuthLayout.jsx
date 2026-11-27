import Image from "next/image";
import { cn } from "@/lib/utils";
import "./AuthLayout.css";

// Auth screens (sign-in, sign-up, accept-invite, passwords), BEM block: .auth-layout.
// `intro` is an optional muted line under the title.
// Gradient hero on the left, form panel on the right. The hero is hidden below 1024px,
// so phones only see the form.
export function AuthLayout({
    heroTitle,
    heroBody,
    title,
    intro,
    children,
    className,
}) {
    return (
        <main className={cn("auth-layout", className)}>
            {/* Background image. From 1024px it stops 50px under the right panel so the rounded corner shows it. */}
            <div className="auth-layout__background">
                <Image
                    src="/onboarding_image.webp"
                    alt=""
                    fill
                    priority
                    sizes="(min-width: 1024px) 60vw, 100vw"
                    className="auth-layout__background-image"
                />
            </div>

            {/* Left: logo + message */}
            <section className="auth-layout__hero">
                <Image src="/logo.svg" alt="FlowOui" width={215} height={51} />
                <h2 className="auth-layout__hero-title">{heroTitle}</h2>
                <p className="auth-layout__hero-body">{heroBody}</p>
            </section>

            {/* Right: page title + form (children). Below 1024px it's a floating card so the gradient shows around it. */}
            <section className="auth-layout__panel">
                <div className="auth-layout__panel-inner">
                    <h1 className="auth-layout__title">{title}</h1>
                    {intro && <p className="auth-layout__intro">{intro}</p>}
                    {children}
                </div>
            </section>
        </main>
    );
}
