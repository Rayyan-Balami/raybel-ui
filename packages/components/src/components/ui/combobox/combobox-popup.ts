import "@ui-sdk/web/combobox";
import { definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/web";
import { onPropertySet, uid } from "@/lib/ui/utils";

// What popup mode leaves to the page: anchor the content, move focus in and back, and name
// the chosen values on the trigger. The SDK clears the query and labels its input itself.

/** True when the event target is a button that opens another popup (combobox, select, menu, …). */
function isOtherPopupTrigger(target: EventTarget | null) {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      "ui-combobox-trigger button, ui-select-trigger button, ui-menu-trigger button, ui-popover-trigger button, ui-date-picker-trigger button",
    ),
  );
}

type ComboboxRoot = HTMLElement & {
  value?: string | string[] | null;
};

const labelOf = (root: HTMLElement, value: string) => {
  const item = [...root.querySelectorAll<HTMLElement>("ui-combobox-item")].find(
    (el) => el.getAttribute("value") === value,
  );
  return item?.getAttribute("label") || item?.textContent?.trim() || value;
};

const triggerButton = (root: HTMLElement) =>
  root.querySelector<HTMLButtonElement>(
    ":scope > ui-combobox-trigger button, :scope > div ui-combobox-trigger button",
  );

const wireTriggerLabel = (
  root: ComboboxRoot,
  button: HTMLButtonElement,
  signal: AbortSignal,
) => {
  const label = button.querySelector<HTMLElement>("[data-combobox-label]");
  if (!label) return;
  // Kept on the element: after a reconnect the label already shows a value.
  label.dataset.emptyText ??= label.textContent?.trim() ?? "";
  const placeholder = label.dataset.emptyText;
  // A trigger with a name of its own keeps it, followed by the value it would otherwise hide.
  button.dataset.ownName ??= button.getAttribute("aria-label") ?? "";
  const name = button.dataset.ownName;
  const paint = (value: ComboboxRoot["value"] = root.value) => {
    const text = [value ?? []]
      .flat()
      .filter(Boolean)
      .map((entry) => labelOf(root, entry))
      .join(", ");
    label.textContent = text || placeholder;
    label.toggleAttribute("data-placeholder", !text);
    if (name)
      button.setAttribute("aria-label", text ? `${name}: ${text}` : name);
  };
  paint();
  root.addEventListener(
    "valuechange",
    (event) => {
      paint((event as CustomEvent<{ value: string | null }>).detail.value);
    },
    { signal },
  );
  signal.addEventListener(
    "abort",
    onPropertySet(root, "value", () => paint()),
  );
  // Nor does setting the attribute.
  const attribute = new MutationObserver(() => paint());
  attribute.observe(root, { attributeFilter: ["value"] });
  signal.addEventListener("abort", () => attribute.disconnect());
};

const wire = (root: ComboboxRoot, signal: AbortSignal) => {
  const content = root.querySelector<HTMLElement>("ui-combobox-content");
  if (!content) return;

  const popupInput = root.querySelector(
    "ui-combobox-content ui-combobox-input",
  );
  const fieldInput = root.querySelector<HTMLElement>(
    ":scope > ui-combobox-input, :scope > div ui-combobox-input, :scope > ui-input-group ui-combobox-input",
  );

  // The SDK scrolls a highlighted row fully into view, for the mouse too, so hovering a
  // half-visible row drags the list. Put it back; the arrow keys still scroll.
  const list = root.querySelector<HTMLElement>("ui-combobox-list");
  if (list) {
    let top = 0;
    const keep = () => {
      top = list.scrollTop;
    };
    list.addEventListener("pointermove", keep, { capture: true, signal });
    list.addEventListener(
      "pointermove",
      () => {
        list.scrollTop = top;
      },
      { signal },
    );
  }

  if (fieldInput) {
    // Inside an InputGroup the popup lines up with the whole group, not the bare input.
    const field =
      fieldInput.closest<HTMLElement>("ui-input-group") ?? fieldInput;
    field.id ||= uid("combobox-field");
    content.setAttribute("anchor", `#${CSS.escape(field.id)}`);
    return;
  }

  const button = triggerButton(root);
  if (!button) return;
  button.id ||= uid("combobox-trigger");
  content.setAttribute("anchor", `#${CSS.escape(button.id)}`);
  wireTriggerLabel(root, button, signal);

  // A required field with nothing chosen: the browser cannot focus the hidden control itself.
  root.addEventListener(
    "invalid",
    () => {
      const first = root
        .closest("form")
        ?.querySelector(":invalid:not(fieldset)");
      if (first && root.contains(first)) queueMicrotask(() => button.focus());
    },
    { capture: true, signal },
  );

  // Set when the popup was closed by the user going somewhere else.
  let left = false;
  let otherPopup = false;
  // Set when a pointer closed it, so focus goes back without the keyboard's ring.
  let pointer = false;

  type OpenChangeDetail = {
    value: boolean;
    reason?: string;
    event?: Event;
  };

  root.addEventListener(
    "openchange",
    (event) => {
      const detail = (event as CustomEvent<OpenChangeDetail>).detail;
      if (detail.value) {
        if (!popupInput) return;
        queueMicrotask(() =>
          root
            .querySelector<HTMLInputElement>("ui-combobox-content input")
            ?.focus(),
        );
        return;
      }
      // A click made by Enter or Space counts no presses.
      const { event: cause } = detail;
      pointer =
        cause instanceof MouseEvent &&
        (cause.type !== "click" || cause.detail > 0);
      left = detail.reason === "outside-press" || detail.reason === "focus-out";
      // Another popup's button may not take focus on a press, so it is named here.
      otherPopup = left && isOtherPopupTrigger(detail.event?.target ?? null);
    },
    { signal },
  );

  root.addEventListener(
    "openchangecomplete",
    (event) => {
      if ((event as CustomEvent<{ value: boolean }>).detail.value) return;
      // Leave focus where the user has since put it.
      const at = document.activeElement;
      const elsewhere = at && at !== document.body && !root.contains(at);
      if (!(left && (otherPopup || elsewhere)))
        // Older TypeScript does not list focusVisible, so the options are named.
        button.focus({ focusVisible: !pointer } as FocusOptions);
    },
    { signal },
  );
};

/** Wires the `ui-combobox` it sits in. */
const comboboxPopup = definePrimitive({
  name: "combobox-popup",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({
    root: slot({
      bind: (el) => {
        const listeners = new AbortController();
        wire(el.parentElement as ComboboxRoot, listeners.signal);
        return () => listeners.abort();
      },
    }),
  }),
});

createParts(comboboxPopup, { root: "rb-combobox-popup" });
