import { defineElement } from "@/lib/ui/define";

// ThemeToggleScript.astro reads the same key.
const KEY = "theme";

function createThemeToggle(root: HTMLElement): () => void {
  const group = root.querySelector("ui-menu-radio-group");
  const show = (theme: string) => group?.setAttribute("value", theme);

  const choose = (event: Event) => {
    const theme = (event as CustomEvent<{ value: string }>).detail.value;
    localStorage.setItem(KEY, theme);
    // ThemeToggleScript applies it: the dark rule is written there and nowhere else.
    dispatchEvent(new Event("theme-change"));
    show(theme);
  };

  show(localStorage.getItem(KEY) ?? "system");
  // The event does not bubble, so it is heard on the group itself.
  group?.addEventListener("valuechange", choose);
  return () => group?.removeEventListener("valuechange", choose);
}

defineElement("theme-toggle", { bind: createThemeToggle });
