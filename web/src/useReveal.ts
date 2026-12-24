import { useEffect } from "react";

const TARGETS = "main .section > h2, main .section > .lede, .twins > *, .access, .limits h2, .limits li";

/**
 * Plays a short rise when something scrolls into view. Nothing is hidden beforehand, so without
 * JavaScript, an observer or motion the page is simply all there.
 */
export function useReveal() {
  useEffect(() => {
    if (!("IntersectionObserver" in window) || !Element.prototype.animate) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;
    const waiting = new WeakSet<Element>();
    const observer = new IntersectionObserver((entries) => {
      let batch = 0;
      for (const { target, isIntersecting } of entries) {
        // The first report only tells where it is. What is already on screen stays still.
        if (!isIntersecting) {
          waiting.add(target);
          continue;
        }
        observer.unobserve(target);
        if (!waiting.has(target) || reduced.matches) continue;
        target.animate(
          [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }],
          { duration: 350, delay: Math.min(batch++ * 45, 270), easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "backwards" },
        );
      }
    });
    document.querySelectorAll(TARGETS).forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
}
