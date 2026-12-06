// ==UserScript==
// @name         Double-click tab: detach / merge back
// @description  Double-click a tab to move it into its own non-maximized window. Double-click a tab inside a detached window (even a single-tab one) to merge that window back into the window it came from.
// @version      1.3
// ==/UserScript==

(function () {
  "use strict";

  const TAB_SELECTOR = ".tabbrowser-tab";

  /**
   * A window opened with gBrowser.replaceTabsWithWindow() inherits the
   * maximized state of its opener. Put it back into normal state.
   */
  function unmaximize(win) {
    const apply = () => {
      try {
        if (win.closed) {
          return;
        }
        if (
          win.windowState === win.STATE_MAXIMIZED &&
          typeof win.restore === "function"
        ) {
          win.restore();
        }
      } catch (ex) {
        // The window may not be fully initialized yet; the next attempt will run.
      }
    };

    apply();
    win.addEventListener("load", apply, { once: true });
    setTimeout(apply, 800);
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
        console.error("[double-click-tab-detach] could not move tab:", tab.label);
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
        console.error("[double-click-tab-detach] merge failed:", ex);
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
      // Takes the context tab and honors the current multi-selection.
      const win = gBrowser.replaceTabsWithWindow(tab);
      if (win) {
        win.__detachParent = window;
        unmaximize(win);
      }
    } catch (ex) {
      console.error("[double-click-tab-detach] detach failed:", ex);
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
