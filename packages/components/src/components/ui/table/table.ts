import { defineElement } from "@/lib/ui/define";

// A table that scrolls sideways when it is wider than its place. The primitive binds to the <table>.
defineElement("table", { child: "table" });
