import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

// Text that opens into a field where it stands. Both halves share one box, so
// nothing moves between them.
const inlineTextVariants = cva(
  "-mx-step-2 block w-[calc(100%+var(--spacing-step-4))] rounded-md px-step-2 py-step-1 text-start wrap-anywhere whitespace-pre-wrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
  {
    variants: {
      size: {
        title: "text-title",
        body: "text-body",
        ui: "text-ui",
      },
      tone: {
        name: "font-medium",
        title: "font-semibold",
        quiet: "text-muted-foreground",
      },
    },
    defaultVariants: { size: "ui", tone: "name" },
  }
)

type Variants = VariantProps<typeof inlineTextVariants>

function InlineText({
  size,
  tone,
  empty = false,
  ...props
}: Omit<React.ComponentProps<"button">, "className"> & Variants & { empty?: boolean }) {
  return (
    <button
      type="button"
      data-slot="inline-text"
      className={cn(
        inlineTextVariants({ size, tone }),
        "cursor-text hover:bg-muted",
        empty && "text-muted-foreground"
      )}
      {...props}
    />
  )
}

function InlineTextarea({
  size,
  tone,
  ...props
}: Omit<React.ComponentProps<"textarea">, "className"> & Variants) {
  return (
    <textarea
      data-slot="inline-textarea"
      rows={1}
      // A phone zooms into a field whose text is under 16px.
      className={cn(
        inlineTextVariants({ size, tone }),
        "field-sizing-content resize-none bg-muted text-foreground placeholder:text-muted-foreground aria-invalid:ring-3 aria-invalid:ring-destructive/40",
        size !== "title" && "max-md:text-base"
      )}
      {...props}
    />
  )
}

export { InlineText, InlineTextarea, type Variants as InlineTextVariants }
