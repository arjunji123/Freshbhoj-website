import { Fragment } from "react";

/** Renders text with every "Bhoju" in the Mochiy Pop One brand font. */
export function BhojuText({ children }: { children: string }) {
  return (
    <>
      {children.split(/(Bhoju)/g).map((part, i) =>
        part === "Bhoju" ? (
          <span key={i} className="font-bhoju">{part}</span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
