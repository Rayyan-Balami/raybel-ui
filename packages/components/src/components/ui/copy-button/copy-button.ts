import { defineElement } from "@/lib/ui/define";

/** How long the button says it has copied, in milliseconds. */
const SHOWN = 2000;

function createCopyButton(root: HTMLElement): () => void {
  // A live region, so a screen reader hears the copy without the focus moving.
  const status = root.querySelector('[data-slot="copy-button-status"]');
  let timer: ReturnType<typeof setTimeout> | undefined;

  const reset = () => {
    clearTimeout(timer);
    root.removeAttribute("data-copied");
    if (status) status.textContent = "";
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(root.dataset.value ?? "");
    } catch {
      // The browser refused, or the page is not on https: say nothing rather than claim a copy.
      return;
    }
    reset();
    root.toggleAttribute("data-copied", true);
    if (status) status.textContent = "Copied";
    timer = setTimeout(reset, SHOWN);
  };

  root.addEventListener("click", copy);
  return () => {
    root.removeEventListener("click", copy);
    reset();
  };
}

defineElement("copy-button", { bind: createCopyButton });
