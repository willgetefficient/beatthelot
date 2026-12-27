(function () {
  "use strict";
  var FEE = 599;
  var examples = [
    {
      badge: "Verified Dec 2026 · New · Full-size pickup",
      vehicle: "2026 Ford F-150 Lariat SuperCrew 4x4, 3.5L EcoBoost",
      buyer: "Local: Maplecrest Ford of Mendham, NJ",
      source: "Granger Ford, Granger, IA",
      localLabel: "Local advertised price",
      remoteLabel: "Out-of-state advertised price",
      localOtd: 62549,
      remoteOtd: 56693,
      shipping: 900,
      detail: "Local VIN 1FTFW5L86TKF75462, MSRP $69,690, Your Price $62,549. Remote VIN 1FTFW5L88TKE98075, MSRP $69,430, Granger Price $56,693 including $180 doc fee. Conditional $1,000 rebate not counted.",
      links: [
        ["Local listing", "https://www.maplecrestford.com/new/Ford/2026-Ford-F-150-a770e154ac182461fa5f27e270029626.htm"],
        ["Out-of-state listing", "https://www.grangerford.com/new-Des+Moines-2026-Ford-F+150-Lariat-1FTFW5L88TKE98075"]
      ]
    },
    {
      badge: "Verified Dec 2026 · New · Full-size 3-row SUV",
      vehicle: "2026 Ford Expedition Active 4x4",
      buyer: "Local: Wayne Ford, Wayne, NJ",
      source: "Granger Ford, Granger, IA",
      localLabel: "Local advertised price",
      remoteLabel: "Out-of-state advertised price",
      localOtd: 73178,
      remoteOtd: 66801,
      shipping: 900,
      detail: "Local VIN 1FMJU1J82TEA50937, MSRP $74,690 minus posted dealer discount $1,512 = $73,178. The dealer page does not itemize a doc fee. Remote VIN 1FMJU1J89TEA46092, MSRP $75,445, Granger Price $66,801 including $180 doc fee. Conditional $1,000 rebate not counted.",
      links: [
        ["Local listing", "https://www.waynefordcars.com/inventory/new-2026-ford-expedition-active-4x4-regular-1fmju1j82tea50937/"],
        ["Out-of-state listing", "https://www.grangerford.com/new-Des+Moines-2026-Ford-Expedition-Active-1FMJU1J89TEA46092"]
      ]
    }
  ];
  function money(v) { return v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  var grid = document.getElementById("savings-grid");
  examples.forEach(function (ex) {
    var allIn = ex.remoteOtd + ex.shipping + FEE;
    var card = el("article", "deal-card");
    card.appendChild(el("p", "badge", ex.badge));
    card.appendChild(el("h3", null, ex.vehicle));
    card.appendChild(el("p", "deal-route", ex.buyer + " buyer · sourced in " + ex.source));
    var dl = el("dl");
    [[ex.localLabel || "Local OTD", ex.localOtd], [ex.remoteLabel || "Out-of-state OTD", ex.remoteOtd], ["Insured shipping (estimate)", ex.shipping], ["BeatTheLot fee", FEE], ["All-in delivered", allIn]].forEach(function (row, i) {
      var d = el("div", i === 4 ? "deal-total" : null);
      d.appendChild(el("dt", null, row[0]));
      d.appendChild(el("dd", null, money(row[1])));
      dl.appendChild(d);
    });
    card.appendChild(dl);
    var save = el("p", "deal-save", "Net savings ");
    save.appendChild(el("strong", null, money(ex.localOtd - allIn)));
    card.appendChild(save);
    if (ex.detail) card.appendChild(el("p", "deal-detail", ex.detail));
    if (ex.links) {
      var links = el("p", "deal-links");
      ex.links.forEach(function (pair, idx) {
        if (idx) links.appendChild(document.createTextNode(" · "));
        var a = el("a", null, pair[0]);
        a.href = pair[1];
        a.rel = "noopener noreferrer";
        a.target = "_blank";
        links.appendChild(a);
      });
      card.appendChild(links);
    }
    grid.appendChild(card);
  });

  var faqs = [
    ["Does the factory warranty or CPO coverage still apply if I buy out of state?", "Yes. Manufacturer warranties and certified pre-owned coverage travel with the vehicle, not the selling ZIP code. You can have warranty work done at a franchised dealer near you. We confirm the remaining coverage on the specific car before you approve the Deal Sheet."],
    ["How do sales tax and registration work on an out-of-state purchase?", "In most cases you pay sales tax where you register the car, not where the dealer is located. The Deal Sheet itemizes the vehicle price, shipping, our fee, and estimated tax, title, and registration for your home state. Rules vary, so we flag anything unusual for your ZIP before you sign."],
    ["Do you inspect used cars before I commit?", "For used and many CPO vehicles, we recommend an independent pre-purchase inspection at or near the selling dealer. We can coordinate the inspection and share the report with you. You approve the car only after you have seen the numbers and the condition notes."],
    ["Is shipping insured?", "Yes. We arrange insured door-to-door transport, open or enclosed depending on the vehicle. Before dispatch we share the carrier, the delivery window, and the coverage so you know how the car is protected in transit."],
    ["What if you cannot beat my local quote?", "Then you do not pay. If we cannot beat your best local out-the-door quote after shipping and our $599 fee, the $199 deposit is refunded and you owe nothing else. You keep shopping locally with a clearer picture of the market."],
    ["Who is this for?", "Buyers in expensive metros—especially the Northeast and other high-cost cities—shopping roughly $30,000–$70,000 SUVs, trucks, hybrids, and CPO or near-luxury cars. Those markets often run $3,000–$6,000+ above comparable inventory in the Midwest and Southeast."]
  ];
  var list = document.getElementById("faq-list");
  faqs.forEach(function (f, i) {
    var item = el("div", "faq-item");
    var btn = el("button");
    btn.type = "button";
    btn.setAttribute("aria-expanded", i === 0 ? "true" : "false");
    var q = el("span", null, f[0]);
    var sign = el("span", null, i === 0 ? "–" : "+");
    sign.setAttribute("aria-hidden", "true");
    btn.appendChild(q); btn.appendChild(sign);
    var p = el("p", null, f[1]);
    p.hidden = i !== 0;
    btn.addEventListener("click", function () {
      var open = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", open ? "false" : "true");
      sign.textContent = open ? "+" : "–";
      p.hidden = open;
    });
    item.appendChild(btn); item.appendChild(p);
    list.appendChild(item);
  });

  var sticky = document.getElementById("sticky-cta");
  var intake = document.getElementById("intake");
  function onScroll() {
    var pastHero = window.scrollY > 420;
    var formTop = intake ? intake.getBoundingClientRect().top : Infinity;
    sticky.hidden = !(pastHero && formTop > window.innerHeight * 0.7);
  }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  var form = document.getElementById("intake-form");
  var err = document.getElementById("form-error");
  var btn = document.getElementById("submit-btn");
  var zip = form.elements.zip;
  zip.addEventListener("input", function () { zip.value = zip.value.replace(/\D/g, "").slice(0, 5); });

  function showError(msg) { err.textContent = msg; err.hidden = false; }

  function showConfirm(firstName) {
    var slot = document.getElementById("intake-slot");
    slot.textContent = "";
    var box = el("div", "confirm");
    box.setAttribute("role", "status");
    box.tabIndex = -1;
    box.appendChild(el("p", "kicker", "Request received"));
    box.appendChild(el("h3", null, "Thanks, " + firstName + ". We have your search."));
    var ol = el("ol");
    ol.appendChild(el("li", null, "We review your vehicle, ZIP, and local quote within one business day."));
    ol.appendChild(el("li", null, "If we can help, we confirm the search and collect the $199 refundable deposit to start. This form does not charge you."));
    ol.appendChild(el("li", null, "We source comps nationwide, negotiate itemized out-the-door quotes, and send a side-by-side Deal Sheet. The remaining $400 is due only when we lock your deal."));
    box.appendChild(ol);
    var q = el("p", null, "Questions before then? Email ");
    var a = el("a", null, "hello@beatthelot.com");
    a.href = "mailto:hello@beatthelot.com";
    q.appendChild(a); q.appendChild(document.createTextNode("."));
    box.appendChild(q);
    var again = el("button", "btn btn-ghost", "Submit another request");
    again.type = "button";
    again.addEventListener("click", function () { window.location.href = "/#intake"; window.location.reload(); });
    box.appendChild(again);
    slot.appendChild(box);
    box.scrollIntoView({ behavior: "smooth", block: "center" });
    box.focus();
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    err.hidden = true;
    var fd = new FormData(form);
    var data = {};
    ["vehicle", "category", "condition", "budget", "zip", "localQuote", "timeline", "payment", "fullName", "email", "phone", "notes", "website"].forEach(function (k) {
      data[k] = (fd.get(k) || "").toString();
    });
    if (data.vehicle.trim().length < 2) return showError("Tell us the vehicle you want, or enter “Open to suggestions”.");
    if (!data.category) return showError("Choose a vehicle category.");
    if (!data.condition) return showError("Choose a condition.");
    if (!data.budget) return showError("Choose a target budget.");
    if (!/^\d{5}$/.test(data.zip)) return showError("Enter a 5-digit ZIP code.");
    if (!data.timeline) return showError("Choose a timeline.");
    if (!data.payment) return showError("Choose financing, cash, or lease.");
    if (data.fullName.trim().length < 2) return showError("Enter your full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) return showError("Enter a valid email address.");
    if (data.phone.replace(/\D/g, "").length < 10) return showError("Enter a phone number with at least 10 digits.");
    btn.disabled = true; btn.textContent = "Sending…";
    fetch("/api/leads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok) { showError(res.j.error || "Please check the form and try again."); return; }
        showConfirm(res.j.firstName || "there");
      })
      .catch(function () { showError("We could not send your request. Please try again."); })
      .finally(function () { btn.disabled = false; btn.textContent = "Start my search"; });
  });
})();
