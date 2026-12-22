// Hides the loading screen in index.html once the app says it is ready (or after 8 seconds).
// A file, not an inline script, so the Content-Security-Policy can allow scripts from this site only.
(function () {
  var loader = document.getElementById("boot-loader");
  if (!loader) return;
  var hidden = false;
  function hideLoader() {
    if (hidden) return;
    hidden = true;
    loader.classList.add("boot-loader--ready");
    setTimeout(function () {
      loader.classList.add("boot-loader--hidden");
      loader.addEventListener(
        "transitionend",
        function () {
          loader.remove();
        },
        { once: true },
      );
    }, 250);
  }
  window.addEventListener("app-ready", hideLoader, { once: true });
  setTimeout(hideLoader, 8000);
})();
