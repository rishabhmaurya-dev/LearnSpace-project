import { useEffect, useRef } from "react";
import "./Scroll.css";

const DEFAULT_SELECTOR = "[data-scroll]";

export default function Scroll({
  children,
  selector = DEFAULT_SELECTOR,
  threshold = 0.12,
  rootMargin = "0px 0px -10% 0px",
  once = true,
  auto = true,
}) {
  const rootRef = useRef(null);

  useEffect(() => {
    const rootEl = rootRef.current;
    if (!rootEl) return;

    const scrollParent =
      rootEl.closest(".content") ||
      rootEl.closest("main") ||
      rootEl.closest("[data-scroll-root]") ||
      null;

    const autoTargets = auto
      ? Array.from(
          rootEl.querySelectorAll(
            "section, article, [class*='Card'], [class*='card'], [class*='Panel'], [class*='panel'], [class*='Module'], [class*='module']"
          )
        ).filter((el) => !el.hasAttribute("data-scroll") && !el.closest("[data-scroll-ignore]"))
      : [];

    autoTargets.forEach((el) => el.setAttribute("data-scroll", "fade-up"));

    const nodes = Array.from(rootEl.querySelectorAll(selector));
    if (!nodes.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-scroll-visible");
            if (once) observer.unobserve(entry.target);
          } else if (!once) {
            entry.target.classList.remove("is-scroll-visible");
          }
        });
      },
      { threshold, rootMargin, root: scrollParent || null }
    );

    nodes.forEach((node) => observer.observe(node));

    return () => observer.disconnect();
  }, [children, selector, threshold, rootMargin, once, auto]);

  return (
    <div ref={rootRef} className="scroll-wrapper">
      {children}
    </div>
  );
}
