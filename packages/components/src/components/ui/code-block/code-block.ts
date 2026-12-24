import { defineElement } from "@/lib/ui/define";
import { uid } from "@/lib/ui/utils";

/** Show more and Show less, for a block with `collapsible` content. */
function createCodeBlock(root: HTMLElement): () => void {
  const content = root.querySelector<HTMLElement>(
    '[data-slot="code-block-content"][data-collapsible]',
  );
  const button = root.querySelector<HTMLElement>(
    '[data-part="code-block-expand-trigger"]',
  );
  if (!content || !button) return () => {};
  const footer = button.closest<HTMLElement>('[data-slot="code-block-footer"]');
  content.id ||= uid("code-block");
  button.setAttribute("aria-controls", content.id);

  const toggle = () => {
    const open = !root.hasAttribute("data-expanded");
    root.toggleAttribute("data-expanded", open);
    button.setAttribute("aria-expanded", String(open));
    if (!open) content.scrollTop = 0;
  };
  // Code that fits needs no button. It has no height yet inside a closed tab or <details>.
  const fit = new ResizeObserver(() => {
    if (!footer || root.hasAttribute("data-expanded")) return;
    footer.hidden =
      content.clientHeight > 0 &&
      content.scrollHeight <= content.clientHeight + 1;
  });

  fit.observe(content);
  button.addEventListener("click", toggle);
  return () => {
    fit.disconnect();
    button.removeEventListener("click", toggle);
  };
}

defineElement("code-block", { bind: createCodeBlock });
