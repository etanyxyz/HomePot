/**
 * Select helpers for Lit templates (plan §5).
 *
 * Lit commits a ``.value`` binding on a <select> before its <option>
 * children exist, so the browser keeps the first option selected — the
 * "Repeats resets to weekly" bug. Setting the value in the component's
 * ``updated()`` lifecycle, once the options are in the DOM, is
 * deterministic in every browser and in the happy-dom tests.
 */

/** Set the value of a <select> found by id inside a shadow root. */
export function syncSelect(root: ShadowRoot | null | undefined, id: string, value: string): void {
  const select = root?.querySelector<HTMLSelectElement>(`#${id}`);
  if (select !== null && select !== undefined) {
    select.value = value;
  }
}
