import {
  createLocalStorage,
  createPreference,
  definePrimitive,
} from "@ui-sdk/core";
import { createParts, wrappedChild } from "@ui-sdk/web";

/** The person's choice, kept between visits and shared by every toggle on the page. */
const theme = createPreference({
  values: ["light", "dark", "system"],
  defaultValue: "system",
  attribute: "data-theme",
  global: true,
  // ThemeToggleScript.astro reads the same key.
  storage: createLocalStorage("theme"),
});

// ThemeToggleScript applies it: the dark rule is written there and nowhere else.
theme.subscribe(() => dispatchEvent(new Event("theme-change")));

/** A menu that chooses the light, dark or system theme. */
const themeToggle = definePrimitive({
  name: "theme-toggle",
  state: () => ({ theme: theme.initialState }),
  api: () => ({
    setTheme: (value: "light" | "dark" | "system") => theme.set(value),
  }),
  agent: { actions: ["setTheme"] },
  slots: (slot) => ({
    root: slot({
      bind: (_el, part) => theme.follow(part.store, "theme"),
    }),
    group: slot({
      // The event does not bubble, so it is heard on the radio group itself.
      bind: (el, part) => {
        const show = () =>
          el.setAttribute("value", part.store.get().theme.value);
        const choose = (event: Event) =>
          part.api.setTheme((event as CustomEvent).detail.value);
        show();
        el.addEventListener("valuechange", choose);
        const stop = part.store.subscribe(show);
        return () => {
          el.removeEventListener("valuechange", choose);
          stop();
        };
      },
    }),
  }),
});

createParts(themeToggle, {
  root: { tag: "rb-theme-toggle", api: ["setTheme"] },
  group: {
    tag: "rb-theme-toggle-group",
    target: wrappedChild("ui-menu-radio-group"),
    display: "contents",
  },
});
