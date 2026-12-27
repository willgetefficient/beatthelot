(function () {
  "use strict";
  var STATUSES = ["New", "Sourcing", "Negotiating", "Deal Sent", "Closed"];
  var leads = [];
  var filter = "All";
  var root = document.getElementById("leads-root");
  var filters = document.getElementById("filters");
  var shown = document.getElementById("shown");
  var errBox = document.getElementById("admin-error");

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function setError(msg) { errBox.textContent = msg || ""; errBox.hidden = !msg; }
  function formatWhen(value) {
    var d = new Date(value);
    if (isNaN(d.getTime())) return value;
    return d.toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) + " ET";
  }
  function api(path, opts) {
    opts = opts || {};
    opts.credentials = "same-origin";
    opts.headers = Object.assign({ "x-beatthelot-admin": "1" }, opts.headers || {});
    opts.cache = "no-store";
    return fetch(path, opts).then(function (r) {
      if (r.status === 401) { window.location.reload(); throw new Error("unauthorized"); }
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.error || "Request failed");
        return j;
      });
    });
  }

  function renderFilters(visibleCount) {
    filters.textContent = "";
    ["All"].concat(STATUSES).forEach(function (s) {
      var b = el("button", filter === s ? "is-active" : null, s);
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", filter === s ? "true" : "false");
      var count = s === "All" ? leads.length : leads.filter(function (l) { return l.status === s; }).length;
      b.appendChild(el("span", null, String(count)));
      b.addEventListener("click", function () { filter = s; render(); });
      filters.appendChild(b);
    });
    shown.textContent = visibleCount + " shown";
  }

  function field(dl, label, value) {
    var d = el("div");
    d.appendChild(el("dt", null, label));
    d.appendChild(el("dd", null, value || "—"));
    dl.appendChild(d);
  }

  function card(lead) {
    var art = el("article", "lead-card");
    var header = el("header");
    var left = el("div");
    left.appendChild(el("p", "kicker", formatWhen(lead.created_at)));
    left.appendChild(el("h2", null, lead.full_name));
    var contact = el("p");
    var mail = el("a", null, lead.email); mail.href = "mailto:" + lead.email;
    var tel = el("a", null, lead.phone); tel.href = "tel:" + lead.phone.replace(/[^\d+]/g, "");
    contact.appendChild(mail); contact.appendChild(document.createTextNode(" · ")); contact.appendChild(tel);
    left.appendChild(contact);
    header.appendChild(left);

    var label = el("label", null, "Status");
    var sel = el("select");
    STATUSES.forEach(function (s) { var o = el("option", null, s); o.value = s; sel.appendChild(o); });
    sel.value = lead.status;
    sel.addEventListener("change", function () {
      var next = sel.value;
      var prev = lead.status;
      setError("");
      sel.disabled = true;
      api("/api/leads/" + encodeURIComponent(lead.id), { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: next }) })
        .then(function (j) { lead.status = j.lead.status; render(); })
        .catch(function () { lead.status = prev; sel.value = prev; setError("Could not update that lead. Refresh and try again."); })
        .finally(function () { sel.disabled = false; });
    });
    label.appendChild(sel);
    header.appendChild(label);
    art.appendChild(header);

    var dl = el("dl");
    field(dl, "Vehicle", lead.vehicle);
    field(dl, "Condition", lead.condition);
    field(dl, "Budget", lead.budget);
    field(dl, "ZIP", lead.zip);
    field(dl, "Local quote", lead.local_quote);
    field(dl, "Timeline", lead.timeline);
    field(dl, "Payment", lead.payment);
    art.appendChild(dl);
    if (lead.notes) art.appendChild(el("p", "lead-notes", "Client notes: " + lead.notes));

    var notesWrap = el("div", "admin-notes");
    var notesLabel = el("label", null, "Internal notes");
    var ta = el("textarea");
    ta.rows = 3;
    ta.maxLength = 4000;
    ta.value = lead.admin_notes || "";
    ta.placeholder = "Sourcing notes, dealer quotes, next steps…";
    notesLabel.appendChild(ta);
    notesWrap.appendChild(notesLabel);
    var actions = el("div", "admin-actions");
    var save = el("button", "btn btn-ghost btn-small", "Save notes");
    save.type = "button";
    var savedMsg = el("span", "saved-msg");
    save.addEventListener("click", function () {
      setError("");
      save.disabled = true;
      api("/api/leads/" + encodeURIComponent(lead.id), { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ admin_notes: ta.value }) })
        .then(function (j) { lead.admin_notes = j.lead.admin_notes; savedMsg.textContent = "Saved"; setTimeout(function () { savedMsg.textContent = ""; }, 2000); })
        .catch(function () { setError("Could not save notes. Refresh and try again."); })
        .finally(function () { save.disabled = false; });
    });
    var del = el("button", "btn btn-danger btn-small", "Delete");
    del.type = "button";
    del.addEventListener("click", function () {
      if (!window.confirm("Delete the lead from " + lead.full_name + "? This cannot be undone.")) return;
      setError("");
      del.disabled = true;
      api("/api/leads/" + encodeURIComponent(lead.id), { method: "DELETE" })
        .then(function () { leads = leads.filter(function (l) { return l.id !== lead.id; }); render(); })
        .catch(function () { del.disabled = false; setError("Could not delete that lead. Refresh and try again."); });
    });
    actions.appendChild(save); actions.appendChild(savedMsg); actions.appendChild(del);
    notesWrap.appendChild(actions);
    art.appendChild(notesWrap);
    return art;
  }

  function render() {
    var visible = filter === "All" ? leads : leads.filter(function (l) { return l.status === filter; });
    renderFilters(visible.length);
    root.textContent = "";
    if (visible.length === 0) {
      var empty = el("div", "empty-leads");
      empty.appendChild(el("h2", null, "No requests yet"));
      empty.appendChild(el("p", null, "New intake forms from the landing page will land here as soon as someone submits."));
      root.appendChild(empty);
      return;
    }
    var listEl = el("div", "lead-list");
    visible.forEach(function (l) { listEl.appendChild(card(l)); });
    root.appendChild(listEl);
  }

  api("/api/leads")
    .then(function (j) { leads = j.leads || []; render(); })
    .catch(function (e) { if (e.message !== "unauthorized") { root.textContent = ""; setError("Could not load leads. Refresh and try again."); } });
})();
