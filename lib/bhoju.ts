/** Window event that opens the Bhoju panel from anywhere on the page. */
export const BHOJU_OPEN_EVENT = "bhoju:open";

/** Opens the panel and, if a question is given, asks it straight away. */
export function openBhoju(question?: string) {
  window.dispatchEvent(new CustomEvent<string | undefined>(BHOJU_OPEN_EVENT, { detail: question }));
}

export const BHOJU_QUESTIONS = ["What is FreshBhoj?", "How are kitchens verified?", "What is Bhoj Fit?"];
