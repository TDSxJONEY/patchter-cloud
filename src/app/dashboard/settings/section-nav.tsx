"use client";

/** Sticky settings sub-nav: anchor links plus a scroll spy that marks the
 *  section currently in view. Plain anchors alone leave every item looking
 *  active once the page is scrolled, so the observer owns "active" and the
 *  links only navigate. */

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export type SectionNavSection = {
  id: string;
  label: string;
};

export function SectionNav({ sections }: { sections: ReadonlyArray<SectionNavSection> }) {
  const [activeId, setActiveId] = useState(sections[0]?.id ?? "");

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      // the sticky header is 48px and sections carry scroll-mt-16, so a
      // section counts as current once it clears the header band
      { rootMargin: "-64px 0px -60% 0px", threshold: 0 },
    );
    for (const section of sections) {
      const element = document.getElementById(section.id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [sections]);

  return (
    <nav
      aria-label="Settings sections"
      className="lg:sticky lg:top-16 lg:self-start"
    >
      <ul className="flex gap-1 overflow-x-auto pb-1 text-xs leading-4 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:pb-0">
        {sections.map((section) => {
          const active = section.id === activeId;
          return (
            <li key={section.id} className="shrink-0">
              <a
                href={`#${section.id}`}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "block whitespace-nowrap rounded-md px-2 py-1.5 transition-colors duration-120",
                  active
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                {section.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}