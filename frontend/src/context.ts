/**
 * The shared context every screen receives from the panel (plan §5).
 *
 * Kept in its own module so screens and the panel can import it
 * without a circular dependency.
 */

import type { HomePotStore } from "./store";

export interface ScreenContext {
  store: HomePotStore;
  /** In-app navigation to a real path under /homepot. */
  navigate: (path: string) => void;
  /**
   * Announce a modal so browser/Android Back closes it first
   * (plan §5). The panel pushes a history entry for it; when Back
   * pops that entry the panel calls ``onClose`` so the screen can
   * clear its own dialog state.
   */
  openDialog: (id: string, onClose: () => void) => void;
  /**
   * Close a dialog the user dismissed (cancel, confirm, Escape):
   * pops the history entry the panel pushed for it.
   */
  dismissDialog: (id: string) => void;
}
