import { useEffect, useRef } from "react";
import "./Scroll.css";
function ScrollReveal({ children, className = "", delay = 0 }) {
  const ref = useRef(null);

  useEffect(() => {
    const node = ref.current;

    if (!node) return;

    if (typeof IntersectionObserver === "undefined") {
      node.classList.add("show");

      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          node.classList.add("show");
          observer.unobserve(node);
        }
      },
      {
        threshold: 0,
        rootMargin: "0px 0px -8% 0px",
      },
    );

    observer.observe(node);

    const fallback = window.setTimeout(() => {
      node.classList.add("show");
    }, 1200);

    return () => {
      observer.disconnect();
      window.clearTimeout(fallback);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`scroll-reveal ${className}`}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}

export default ScrollReveal;
