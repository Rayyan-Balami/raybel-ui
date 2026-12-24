import { defineElement } from "@/lib/ui/define";

// A small label. The primitive binds to the element inside <rb-badge>.
defineElement("badge", { child: '[data-slot="badge"]' });
