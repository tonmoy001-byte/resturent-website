// Restaurant concept interactions: menu tabs, photo lightbox, demo reservation check, gentle reveal.
(function () {
  "use strict";

  /* Mobile menu button (created by menu.js) — keep aria-expanded honest */
  var fold = document.querySelector(".ts-fold");
  if (fold) {
    var panel = fold.popoverTargetElement;
    fold.setAttribute("aria-expanded", "false");
    if (panel) {
      panel.addEventListener("toggle", function () {
        fold.setAttribute("aria-expanded", panel.matches(":popover-open") ? "true" : "false");
      });
    }
  }

  /* Menu tabs — arrow keys move, selection follows focus */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  function selectTab(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () { selectTab(tab, false); });
    tab.addEventListener("keydown", function (e) {
      var next = null;
      if (e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
      if (e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
      if (e.key === "Home") next = tabs[0];
      if (e.key === "End") next = tabs[tabs.length - 1];
      if (next) { e.preventDefault(); selectTab(next, true); }
    });
  });

  /* Lightbox — returns focus to the dish that opened it */
  var dialog = document.getElementById("lightbox");
  var dialogImg = document.getElementById("lightbox-img");
  var dialogCaption = document.getElementById("lightbox-caption");
  var lastOpener = null;
  document.querySelectorAll("[data-lightbox]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var img = btn.querySelector("img");
      lastOpener = btn;
      dialogImg.src = img.currentSrc || img.src;
      dialogImg.alt = img.alt;
      dialogCaption.textContent = btn.getAttribute("data-caption") || "";
      dialog.showModal();
      document.getElementById("lightbox-close").focus();
    });
  });
  document.getElementById("lightbox-close").addEventListener("click", function () { dialog.close(); });
  dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener("close", function () { if (lastOpener) lastOpener.focus(); });

  /* Reservation demo — validates on this page, sends nothing */
  var form = document.getElementById("reserve-form");
  var status = document.getElementById("form-status");
  var fields = [
    { id: "f-name", error: "e-name", ok: function (v) { return v.trim().length >= 2; } },
    { id: "f-phone", error: "e-phone", ok: function (v) { return v.replace(/\D/g, "").length >= 7; } },
    { id: "f-date", error: "e-date", ok: function (v) { return !!v; } },
    { id: "f-time", error: "e-time", ok: function (v) { return !!v; } },
    { id: "f-guests", error: "e-guests", ok: function (v) { return !!v; } }
  ];
  var dateInput = document.getElementById("f-date");
  dateInput.min = new Date().toISOString().slice(0, 10);

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var firstBad = null;
    fields.forEach(function (f) {
      var input = document.getElementById(f.id);
      var valid = f.ok(input.value);
      document.getElementById(f.error).hidden = valid;
      input.setAttribute("aria-invalid", valid ? "false" : "true");
      if (!valid && !firstBad) firstBad = input;
    });
    if (firstBad) {
      status.textContent = "A few details are missing — check the marked fields and try again.";
      firstBad.focus();
      return;
    }
    var name = document.getElementById("f-name").value.trim();
    var guests = document.getElementById("f-guests").value;
    var date = document.getElementById("f-date").value;
    var time = document.getElementById("f-time").value;
    status.textContent = "Looks good, " + name + " — table for " + guests + " on " + date +
      " at " + time + ". This is a demo, so nothing was sent. Connect the form before launch.";
  });
  fields.forEach(function (f) {
    document.getElementById(f.id).addEventListener("input", function () {
      document.getElementById(f.error).hidden = true;
      this.setAttribute("aria-invalid", "false");
    });
  });

  /* Reveal on scroll — skipped entirely with reduced motion */
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add("in"); io.unobserve(entry.target); }
      });
    }, { threshold: 0.12 });
    document.querySelectorAll(".ts-flow > section").forEach(function (s) {
      s.classList.add("reveal");
      io.observe(s);
    });
  }
})();
