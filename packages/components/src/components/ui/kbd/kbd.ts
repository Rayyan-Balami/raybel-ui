import { defineElement } from "@/lib/ui/define";

// A key cap. The primitive binds to the native <kbd> inside <rb-kbd>.
defineElement("kbd", { child: "kbd" });
