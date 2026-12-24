/** Turns a Tailwind breakpoint name into the media condition Tailwind itself uses. */
function condition(token: string) {
  const max = token.startsWith("max-");
  const name = max ? token.slice(4) : token;
  const width = getComputedStyle(document.documentElement)
    .getPropertyValue(`--breakpoint-${name}`)
    .trim();
  if (!width) throw new Error(`useBreakpoint: no breakpoint named "${name}"`);
  return max ? `(width < ${width})` : `(width >= ${width})`;
}

/**
 * Watch the screen width with the same words as Tailwind: "md" (md and wider), "max-lg"
 * (narrower than lg), "md:max-lg" (md up to, not including, lg). The widths are read from
 * the theme's --breakpoint-* values, the ones Tailwind uses, so a `max-lg:` class
 * and `useBreakpoint("max-lg")` always agree. `matches` is always current; `onChange` runs
 * when it flips. Call `stop` to stop listening.
 */
export function useBreakpoint(
  spec: string,
  onChange?: (matches: boolean) => void,
): { readonly matches: boolean; stop: () => void } {
  const query = matchMedia(spec.split(":").map(condition).join(" and "));
  const listener = () => onChange?.(query.matches);
  query.addEventListener("change", listener);
  return {
    get matches() {
      return query.matches;
    },
    stop: () => query.removeEventListener("change", listener),
  };
}
