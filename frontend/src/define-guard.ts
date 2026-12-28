/**
 * Tolerate a second evaluation of the bundle in the same document.
 *
 * The panel is registered with a version-bumped module URL
 * (``?v=<manifest version>``), so after an update an already-open page
 * can re-import the bundle while the previous evaluation's custom
 * elements are still registered; ``customElements.define`` would then
 * throw and take the reconnected panel down with it (seen once during
 * the 1.0.0 upgrade test). Skipping names that already exist keeps the
 * first evaluation's elements in place until the user reloads; a fresh
 * page evaluates the bundle exactly once, so the guard never changes
 * normal behaviour. Imported first by the panel entry, before any
 * module whose decorators register elements.
 */

const nativeDefine = customElements.define.bind(customElements);

customElements.define = function (
  this: CustomElementRegistry,
  name: string,
  ctor: CustomElementConstructor,
  options?: ElementDefinitionOptions,
): void {
  if (customElements.get(name) !== undefined) {
    return;
  }
  nativeDefine(name, ctor, options);
} as CustomElementRegistry["define"];
