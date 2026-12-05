import { Fragment } from "react";

/** Renders "Bhoju" in Mochiy Pop One and "Bhoj Fit" as a two-font wordmark
 * (solid "Bhoj" + slanted condensed "Fit"). `fitClassName` sets the Fit colour. */
export function BhojuText({ children, fitClassName = "" }: { children: string; fitClassName?: string }) {
  return (
    <>
      {children.split(/(Bhoju|Bhoj Fit)/g).map((part, i) => {
        if (part === "Bhoju") return <span key={i} className="font-bhoju">{part}</span>;
        if (part === "Bhoj Fit")
          return (
            <span key={i} className="whitespace-nowrap">
              <span className="font-bhojfit-bhoj">Bhoj</span>{" "}
              <span className={`font-bhojfit-fit ${fitClassName}`}>Fit</span>
            </span>
          );
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}
