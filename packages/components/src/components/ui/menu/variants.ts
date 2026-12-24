/**
 * Link rows (`MenuItem asChild`). The wrapper draws no box, so the look has to be set on the
 * link itself, or it keeps the plain link underline and corners.
 */
export const menuItemClass =
  "[&>a]:cursor-pointer [&>a]:rounded-sm [&>a]:no-underline [&>a]:[corner-shape:inherit]";
