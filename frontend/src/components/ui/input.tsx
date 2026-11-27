import * as React from "react";

import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, onWheel, ...props }, ref) => {
    const isNumber = type === "number";
    return (
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          // Number fields: hide the native up/down spinner buttons so the field
          // reads and edits like a normal text box. Direct typing, backspace,
          // select-and-replace, paste and the arrow keys all keep working — only
          // the tiny spinner buttons are removed.
          isNumber &&
            "[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-outer-spin-button]:m-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-inner-spin-button]:m-0",
          className,
        )}
        ref={ref}
        // On a focused number field the mouse wheel would otherwise silently
        // change the value while the user is only trying to scroll the page.
        // Blur on wheel so the page scrolls and the number changes only on
        // purpose; any caller-supplied onWheel still runs.
        onWheel={
          isNumber
            ? (event) => {
                event.currentTarget.blur();
                onWheel?.(event);
              }
            : onWheel
        }
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
