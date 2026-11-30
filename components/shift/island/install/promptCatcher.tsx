/**
 * Chrome hands over its install prompt once, and on a returning visitor it
 * can fire before React has hydrated the wall. This inline script, rendered
 * on the server ahead of InstallGate, keeps the event (and an install that
 * already happened) on window for the wall to pick up. Only on the wall.
 */
export const CAUGHT_PROMPT = "__islandInstallPrompt";
export const CAUGHT_INSTALLED = "__islandInstalled";

/** Chrome's install prompt (not in the DOM typings). */
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const SCRIPT = `(function(){var w=window;w.addEventListener("beforeinstallprompt",function(e){e.preventDefault();w.${CAUGHT_PROMPT}=e;});w.addEventListener("appinstalled",function(){w.${CAUGHT_INSTALLED}=true;});})();`;

export function InstallPromptCatcher() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
