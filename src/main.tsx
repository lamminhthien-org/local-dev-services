/**
 * @fileoverview Frontend entry point for the Local Dev Services desktop app.
 *
 * Mounts the React root inside `#root` and suppresses the native WebView
 * right-click context menu (e.g. "Reload") on non-editable elements while
 * keeping standard Cut/Copy/Paste context menus functional inside inputs.
 */
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

/**
 * Registers the global `contextmenu` listener that blocks the default WebView
 * context menu outside editable controls (`<input>`, `<textarea>`, or
 * `contentEditable` elements).
 *
 * @returns A cleanup function that removes the listener.
 */
export function registerContextMenuGuard(): () => void {
  const handleContextMenu = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable)
    ) {
      return;
    }
    event.preventDefault();
  };

  document.addEventListener("contextmenu", handleContextMenu);
  return () => document.removeEventListener("contextmenu", handleContextMenu);
}

registerContextMenuGuard();

const rootEl = document.getElementById("root");
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
