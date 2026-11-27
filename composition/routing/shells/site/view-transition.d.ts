// The View Transitions API, missing from the DOM types of TypeScript 5.3.
interface ThemeViewTransition {
  finished: Promise<void>;
  skipTransition: () => void;
}

interface Document {
  startViewTransition?: (update: () => void) => ThemeViewTransition;
}
