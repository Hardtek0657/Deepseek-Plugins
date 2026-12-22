/**
 * Host half of "No workspace".
 *
 * The feature is entirely client-side — it creates a Session through the client
 * `sessions` service and navigates with `uiWorkspace` — so this row exists to
 * compose the package and let the Client module loader serve `client.js`. It
 * registers nothing on the Host.
 */
export function apply() {
  // No Host resources: see client.js for the control itself.
}
