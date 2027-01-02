/**
 * Inline on /login, right after the buttons: shows a tap registered when it
 * comes before React is running. The browser then sends the form to
 * /auth/start by itself. Once React runs it handles the tap, the form is never
 * sent, and this stays quiet. Back restores the page, so it undoes itself.
 */
export const EARLY_TAP = `(function () {
  var form = document.querySelector("form[data-sign-in]");
  if (!form) return;
  form.addEventListener("submit", function (event) {
    form.setAttribute("aria-busy", "true");
    if (event.submitter) event.submitter.setAttribute("data-going", "true");
  });
  addEventListener("pageshow", function (event) {
    if (!event.persisted) return;
    form.setAttribute("aria-busy", "false");
    form.querySelectorAll("[data-going]").forEach(function (button) { button.removeAttribute("data-going"); });
  });
})();`;
