/* MediGuideKenya PWA layer — install prompt, offline status, service worker */
(function () {
  "use strict";

  var installBtn = document.getElementById("pwa-install");
  var netChip = document.getElementById("pwa-net");
  var toastEl = document.getElementById("pwa-toast");
  var iosHint = document.getElementById("pwa-ios-hint");
  var deferredPrompt = null;
  var toastTimer = null;

  var standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  function toast(message, ms) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("on"); }, ms || 2600);
  }

  function showInstall() {
    if (standalone || !installBtn) return;
    installBtn.hidden = false;
  }

  function hideInstall() {
    if (installBtn) installBtn.hidden = true;
    if (iosHint) iosHint.hidden = true;
  }

  /* --- Install flow ------------------------------------------------- */
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredPrompt = e;
    showInstall();
  });

  window.addEventListener("appinstalled", function () {
    deferredPrompt = null;
    hideInstall();
    toast("MediGuideKenya installed. Opening from your home screen works offline.", 3400);
  });

  if (installBtn) {
    installBtn.addEventListener("click", function () {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function (choice) {
          if (choice && choice.outcome === "accepted") hideInstall();
          deferredPrompt = null;
        }).catch(function () {});
        return;
      }
      if (isIOS && iosHint) {
        iosHint.hidden = !iosHint.hidden;
        if (!iosHint.hidden) {
          toast("Tap the Share button, then “Add to Home Screen”.", 3600);
        }
        return;
      }
      toast("Open this page in Chrome or Safari on your phone, then use “Add to Home screen” from the menu.", 4200);
    });
  }
  if (iosHint) {
    var closeHint = iosHint.querySelector("button");
    if (closeHint) closeHint.addEventListener("click", function () { iosHint.hidden = true; });
  }

  /* iOS Safari has no beforeinstallprompt: show the button so the hint can open. */
  if (isIOS && !standalone) showInstall();

  /* --- Online / offline indicator ----------------------------------- */
  function setNet(online) {
    if (!netChip) return;
    netChip.textContent = online ? "" : "Offline — saved copy";
    netChip.classList.toggle("on", !online);
  }
  window.addEventListener("online", function () { setNet(true); toast("Back online.", 1800); });
  window.addEventListener("offline", function () { setNet(false); });
  if (navigator.onLine === false) setNet(false);

  /* --- Service worker ----------------------------------------------- */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js", { scope: "./" }).then(function (reg) {
        if (reg.waiting) reg.waiting.postMessage("SKIP_WAITING");
        reg.addEventListener("updatefound", function () {
          var nw = reg.installing;
          if (!nw) return;
          nw.addEventListener("statechange", function () {
            if (nw.state === "installed" && navigator.serviceWorker.controller) {
              nw.postMessage("SKIP_WAITING");
            }
          });
        });
        /* First run: offer install once the app shell is safely cached. */
        if (!reg.active && !standalone && !isIOS) {
          reg.addEventListener("updatefound", function () {});
        }
        setTimeout(function () {
          if (!standalone && !deferredPrompt && !isIOS) showInstall();
        }, 1800);
      }).catch(function () { /* SW unavailable (e.g. file://) — the site still works */ });

      navigator.serviceWorker.addEventListener("message", function (ev) {
        if (ev.data && ev.data.type === "VERSION") {
          document.documentElement.setAttribute("data-pwa", ev.data.version);
        }
      });
      if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage("GET_VERSION");
      }
    });
  }
})();
