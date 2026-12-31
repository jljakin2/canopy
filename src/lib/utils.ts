import { createCn } from "cn/config";

// Class names, merged so a later one replaces an earlier one that sets the
// same thing. It is told Canopy's own tokens (globals.css): without that, a type
// role such as text-ui would be taken for a colour and dropped beside one, and
// a spacing step would not replace a plain one.
export const cn = createCn({
  extend: {
    theme: {
      text: ["caption", "ui", "body", "title", "display", "quote", "quote-lead"],
      font: ["quote"],
      spacing: [
        "step-1",
        "step-2",
        "step-3",
        "step-4",
        "step-5",
        "step-6",
        "step-7",
      ],
      container: ["measure"],
    },
  },
});
