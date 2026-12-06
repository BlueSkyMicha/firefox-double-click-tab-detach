// ==UserScript==
// @name         Double-click tab: detach / merge back
// @description  Double-click a tab to move it into its own normal-sized window. Double-click a tab inside a detached window (even a single-tab one) to merge that window back into the window it came from.
// @version      1.4
// @compatibility  Firefox 161
// ==/UserScript==

(function () {
  "use strict";

  const TAB_SELECTOR = ".tabbrowser-tab";
  const LOG_PREFIX = "[double-click-tab-detach]";

  /**
   * Firefox opens a detached-tab window in the same window state as its
   * opener, and it does so natively (BrowserWindowTracker.openWindow() even
   * adds "suppressanimation" for a maximized opener). Restoring afterwards is
   * therefore always at least one frame late, which shows up as a maximized
   * window that shrinks about a second later.
   *
   * Passing width/height through replaceTabsWithWindow() makes the new window
   * open normal-sized from its very first frame, so no restore is needed.
   */
  function detachGeometry() {
    const screen = window.screen || {};
    const availWidth = screen.availWidth || screen.width || 1280;
    const availHeight = screen.availHeight || screen.height || 800;
    const width = Math.max(720, Math.min(1280, Math.round(availWidth * 0.7)));
    const height = Math.max(500, Math.min(900, Math.round(availHeight * 0.7)));
    return {
      left: Math.round((availWidth - width) / 2),
      top: Math.round((availHeight - height) / 2),
      width,
      height,
    };
  }

  function restoreIfMaximized(win) {
    try {
      if (
        !win.closed &&
        win.windowState === win.STATE_MAXIMIZED &&
        typeof win.restore === "function"
      ) {
        win.restore();
      }
    } catch (ex) {
      // Window not ready yet; the next attempt will run.
    }
  }

  /**
   * Safety net in case a future/older Firefox ignores the geometry features:
   * restore as soon as the window has painted once.
   */
  function ensureNotMaximized(win) {
    if (win.windowState !== win.STATE_MAXIMIZED) {
      return;
    }
    win.addEventListener("MozAfterPaint", () => restoreIfMaximized(win), {
      once: true,
    });
    setTimeout(() => restoreIfMaximized(win), 800);
  }

  /**
   * Move every tab of this window back into the window it was detached from,
   * then close this window. Returns false if the parent is gone.
   */
  function mergeIntoParent(win) {
    const parent = win.__detachParent;
    if (!parent || parent.closed || !parent.gBrowser) {
      return false;
    }

    const dest = parent.gBrowser;
    const source = win.gBrowser;
    const selected = source.selectedTab;
    const tabs = Array.from(source.tabs);
    let newSelected = null;

    for (let tab of tabs) {
      let moved = dest.adoptTab(tab, { tabIndex: dest.tabs.length });
      if (!moved) {
        // Firefox refused to hand the tab over (rare). Keep the window alive
        // instead of silently destroying the remaining tabs.
        console.error(LOG_PREFIX, "could not move tab:", tab.label);
        return true;
      }
      if (tab === selected) {
        newSelected = moved;
      }
    }

    if (newSelected) {
      dest.selectedTab = newSelected;
    }
    if (!win.closed) {
      win.close();
    }
    return true;
  }

  function onDblClick(event) {
    // Only a plain left-button double-click.
    if (event.button !== 0 || event.detail !== 2) {
      return;
    }

    const target = event.target;
    if (!target || target.nodeType !== 1 /* ELEMENT_NODE */) {
      return;
    }

    const tab = target.closest(TAB_SELECTOR);
    if (!tab || tab.localName !== "tab" || tab.closing) {
      return;
    }

    const gBrowser = window.gBrowser;
    const tabStrip = gBrowser && gBrowser.tabContainer;
    if (!tabStrip || !tabStrip.contains(tab)) {
      return;
    }

    // A double-click on the tab close button belongs to the close button.
    if (target.closest(".tab-close-button")) {
      return;
    }

    // Inside a window created by detaching: merge that window back into its
    // parent, regardless of how many tabs it currently holds.
    if (window.__detachParent && !window.__detachParent.closed) {
      event.preventDefault();
      event.stopPropagation();
      try {
        mergeIntoParent(window);
      } catch (ex) {
        console.error(LOG_PREFIX, "merge failed:", ex);
      }
      return;
    }

    // A normal window with a single tab has nothing to detach; let the
    // double-click be handled by Firefox itself.
    if (gBrowser.tabs.length <= 1) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    try {
      // Takes the context tab and honors the current multi-selection. The
      // options are serialized into the new window's feature string, so a
      // maximized opener still yields a normal-sized window from frame one.
      const options =
        window.windowState === window.STATE_MAXIMIZED ? detachGeometry() : {};
      const win = gBrowser.replaceTabsWithWindow(tab, options);
      if (win) {
        win.__detachParent = window;
        ensureNotMaximized(win);
      }
    } catch (ex) {
      console.error(LOG_PREFIX, "detach failed:", ex);
    }
  }

  function init() {
    const gBrowser = window.gBrowser;
    const tabStrip = gBrowser && gBrowser.tabContainer;
    if (!tabStrip) {
      return false;
    }
    if (tabStrip.__doubleClickTabDetachInstalled) {
      return true;
    }
    tabStrip.__doubleClickTabDetachInstalled = true;
    tabStrip.addEventListener("dblclick", onDblClick, true);
    return true;
  }

  if (init()) {
    return;
  }

  // fx-autoconfig injects userChrome scripts at DOMContentLoaded, but
  // gBrowser is attached to the window later by gBrowserInit. Retry on load.
  if (document.readyState === "complete") {
    init();
  } else {
    window.addEventListener("load", init, { once: true });
  }
})();
