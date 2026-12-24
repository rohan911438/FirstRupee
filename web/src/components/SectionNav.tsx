import { useEffect, useState } from "react";

const LINKS = [
  ["demo", "Demo"],
  ["compare", "Compare"],
  ["try", "Try it"],
  ["limits", "Limits"],
];

/** Sticky jump links. The dot on "Demo" or "Try it" shows that something there is still running. */
export function SectionNav({ running }: { running: { demo: boolean; try: boolean } }) {
  const [current, setCurrent] = useState("");

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    // A thin band a third of the way down the screen decides which section is being read.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setCurrent(entry.target.id);
      },
      { rootMargin: "-35% 0px -60% 0px" },
    );
    document.querySelectorAll("header.hero, #demo, #compare, #try, #limits").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <nav className="nav" aria-label="Sections">
      <ul className="wrap">
        {LINKS.map(([id, name]) => (
          <li key={id}>
            <a href={`#${id}`} aria-current={current === id ? "location" : undefined}>
              {name}
              {running[id as keyof typeof running] && (
                <>
                  <span className="nav-dot" aria-hidden="true" />
                  <span className="sr-only"> (running)</span>
                </>
              )}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
