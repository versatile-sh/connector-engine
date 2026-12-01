import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** The shell's band over the content surface where a page's header is drawn, so the surface holds only the content. */
export const HeroSlot = createContext<HTMLElement | null>(null);

/** The top edge of the content surface, full width and sticky, where a page pins its tabs and filters. */
export const BarSlot = createContext<HTMLElement | null>(null);

/** Draws its children in the shell's header band when there is one, else in place (pages outside the shell, server renders). */
export function InHero({ children }: { children: ReactNode }) {
  const slot = useContext(HeroSlot);
  return slot ? createPortal(children, slot) : children;
}

/** Draws its children pinned at the top edge of the content surface when there is one, else in place. */
export function InBar({ children }: { children: ReactNode }) {
  const slot = useContext(BarSlot);
  return slot ? createPortal(children, slot) : children;
}
