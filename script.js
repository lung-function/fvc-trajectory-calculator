(function () {
  "use strict";

  // Frozen multinomial coefficients. These are unchanged from the validated calculator.
  var COEFS = {
    eta2: { b0: 24.63242, b1: -0.2562213, b2: -0.1645991, b3: -0.4688967 },
    eta3: { b0: 41.25459, b1: -0.4780181, b2: -0.3346374, b3: -0.6440946 },
    eta4: { b0: 54.83436, b1: -0.7264913, b2: -0.4979110, b3: -0.6359341 }
  };

  // Updated adjunctive interpretation thresholds. They do not enter the multinomial model.
  var MDC95 = 14.27;
  var MDC95_SENSITIVITY = 12.14;

  var TRAJECTORY_LABELS = {
    1: "Preserved FVC with minimal decline",
    2: "Mild impairment with gradual decline",
    3: "Moderate impairment with steeper decline",
    4: "Severe impairment with early decline and apparent plateau"
  };

  var $ = function (id) { return document.getElementById(id); };
  var form = $("calc-form");
  var fvc0El = $("fvc0");
  var fvctEl = $("fvct");
  var intervalEl = $("interval");
  var emptyState = $("empty-state");
  var resultsBody = $("results-body");

  function setError(inputEl, errorElId, msg) {
    var errEl = $(errorElId);
    if (msg) {
      inputEl.classList.add("invalid");
      inputEl.setAttribute("aria-invalid", "true");
      errEl.textContent = msg;
    } else {
      inputEl.classList.remove("invalid");
      inputEl.removeAttribute("aria-invalid");
      errEl.textContent = "";
    }
  }

  function validate() {
    var ok = true;
    var fvc0 = parseFloat(fvc0El.value);
    var fvct = parseFloat(fvctEl.value);
    var interval = intervalEl.value;

    if (isNaN(fvc0) || fvc0 < 10 || fvc0 > 200) {
      setError(fvc0El, "fvc0-error", "Enter a baseline FVC value between 10 and 200.");
      ok = false;
    } else setError(fvc0El, "fvc0-error", "");

    if (isNaN(fvct) || fvct < 10 || fvct > 200) {
      setError(fvctEl, "fvct-error", "Enter a follow-up FVC value between 10 and 200.");
      ok = false;
    } else setError(fvctEl, "fvct-error", "");

    if (interval !== "3" && interval !== "6") {
      setError(intervalEl, "interval-error", "Select a 3- or 6-month follow-up.");
      ok = false;
    } else setError(intervalEl, "interval-error", "");

    return ok ? { fvc0: fvc0, fvct: fvct, interval: parseInt(interval, 10) } : null;
  }

  function compute(fvc0, fvct, interval) {
    var dFVC = fvct - fvc0;
    var ind6 = interval === 6 ? 1 : 0;

    var eta1 = 0;
    var eta2 = COEFS.eta2.b0 + COEFS.eta2.b1 * fvc0 + COEFS.eta2.b2 * dFVC + COEFS.eta2.b3 * ind6;
    var eta3 = COEFS.eta3.b0 + COEFS.eta3.b1 * fvc0 + COEFS.eta3.b2 * dFVC + COEFS.eta3.b3 * ind6;
    var eta4 = COEFS.eta4.b0 + COEFS.eta4.b1 * fvc0 + COEFS.eta4.b2 * dFVC + COEFS.eta4.b3 * ind6;

    var maxEta = Math.max(eta1, eta2, eta3, eta4);
    var e1 = Math.exp(eta1 - maxEta);
    var e2 = Math.exp(eta2 - maxEta);
    var e3 = Math.exp(eta3 - maxEta);
    var e4 = Math.exp(eta4 - maxEta);
    var denom = e1 + e2 + e3 + e4;

    var probs = [e1 / denom, e2 / denom, e3 / denom, e4 / denom];
    var maxP = Math.max.apply(null, probs);
    var predicted = probs.indexOf(maxP) + 1;
    var confidence = maxP >= 0.70 ? "High-confidence" : (maxP >= 0.50 ? "Probable" : "Indeterminate");

    return { dFVC: dFVC, probs: probs, maxP: maxP, predicted: predicted, confidence: confidence };
  }

  function adjunctiveInterpretation(fvc0, dFVC) {
    var severity;
    if (fvc0 >= 90) severity = "Band 1: ≥90%";
    else if (fvc0 >= 70) severity = "Band 2: 70%–89%";
    else if (fvc0 >= 55) severity = "Band 3: 55%–69%";
    else severity = "Band 4: <55%";

    var earlyWorsening = dFVC <= -5;
    var reliable = Math.abs(dFVC) >= MDC95;
    var pattern = "No predefined phenotype-crossing pattern";
    var guidance = "The probability calculator remains the preferred assignment method.";

    if (fvc0 >= 70 && dFVC <= -MDC95) {
      pattern = "Phenotype-crossing decline";
      guidance = "Avoid relying on baseline severity alone; use the updated FVC level, treat the course as provisional, and consider repeat spirometry in 8–12 weeks.";
    } else if (fvc0 < 55 && dFVC >= MDC95) {
      pattern = "Phenotype-crossing improvement";
      guidance = "Avoid relying on baseline severity alone; use the updated FVC level, treat the course as provisional, and consider repeat spirometry in 8–12 weeks.";
    } else if (fvc0 >= 55 && fvc0 < 70 && dFVC <= -MDC95) {
      pattern = "Large reliable decline from an intermediate baseline";
      guidance = "Use the updated FVC level to assess evolution toward severe impairment and consider repeat spirometry in 8–12 weeks.";
    } else if (fvc0 >= 55 && fvc0 < 70 && dFVC >= MDC95) {
      pattern = "Indeterminate-improving";
      guidance = "Repeat spirometry in 8–12 weeks before relying on the apparent improvement for phenotype interpretation.";
    } else if (reliable) {
      pattern = "Large reliable change without a predefined crossing pattern";
      guidance = "Interpret the updated FVC level in clinical context; the probability-based assignment remains primary.";
    }

    return {
      severity: severity,
      earlyWorsening: earlyWorsening,
      reliable: reliable,
      pattern: pattern,
      guidance: guidance
    };
  }

  function fmtFVC(v) { return Number.isInteger(v) ? v.toFixed(0) : v.toFixed(1); }
  function fmtProb(p) { return p.toFixed(5); }
  function fmtPct(p) { return (p * 100).toFixed(1) + "%"; }

  function setYesNo(el, value, yesText, noText) {
    el.classList.remove("status-yes", "status-no");
    el.classList.add(value ? "status-yes" : "status-no");
    el.textContent = value ? yesText : noText;
  }

  function render(inputs, r) {
    var a = adjunctiveInterpretation(inputs.fvc0, r.dFVC);
    emptyState.hidden = true;
    resultsBody.hidden = false;

    $("out-fvc0").textContent = fmtFVC(inputs.fvc0) + "% predicted";
    $("out-fvct").textContent = fmtFVC(inputs.fvct) + "% predicted";
    $("out-interval").textContent = inputs.interval + " months";
    $("out-dfvc").textContent = (r.dFVC > 0 ? "+" : "") + (Number.isInteger(r.dFVC) ? r.dFVC.toFixed(0) : r.dFVC.toFixed(1)) + " points";

    var predCard = $("prediction-card");
    predCard.classList.remove("t1", "t2", "t3", "t4");
    predCard.classList.add("t" + r.predicted);
    $("predicted-traj").textContent = "Trajectory " + r.predicted;
    $("predicted-description").textContent = TRAJECTORY_LABELS[r.predicted];

    var chip = $("confidence-chip");
    chip.classList.remove("high", "mid", "low");
    chip.classList.add(r.confidence === "High-confidence" ? "high" : (r.confidence === "Probable" ? "mid" : "low"));
    chip.textContent = r.confidence;

    for (var i = 1; i <= 4; i++) {
      $("pct-" + i).textContent = fmtProb(r.probs[i - 1]) + "  (" + fmtPct(r.probs[i - 1]) + ")";
      $("bar-" + i).style.width = (r.probs[i - 1] * 100).toFixed(2) + "%";
    }

    Array.prototype.forEach.call(document.querySelectorAll(".prob-list li"), function (li) {
      li.classList.toggle("winner", parseInt(li.getAttribute("data-traj"), 10) === r.predicted);
    });

    $("out-severity").textContent = a.severity;
    setYesNo($("out-worsening"), a.earlyWorsening, "Yes — decline ≥5 points", "No");
    setYesNo($("out-reliability"), a.reliable, "Yes — |ΔFVC| ≥14.27", "No — below 14.27");
    $("out-crossing").textContent = a.pattern;
    $("out-guidance").textContent = a.guidance;
  }

  function clearResults() {
    resultsBody.hidden = true;
    emptyState.hidden = false;
    [fvc0El, fvctEl, intervalEl].forEach(function (el) {
      el.classList.remove("invalid");
      el.removeAttribute("aria-invalid");
    });
    ["fvc0-error", "fvct-error", "interval-error"].forEach(function (id) { $(id).textContent = ""; });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var inputs = validate();
    if (!inputs) return;
    render(inputs, compute(inputs.fvc0, inputs.fvct, inputs.interval));
  });

  form.addEventListener("reset", function () { setTimeout(clearResults, 0); });

  [fvc0El, fvctEl, intervalEl].forEach(function (el) {
    el.addEventListener("input", function () {
      var errId = { fvc0: "fvc0-error", fvct: "fvct-error", interval: "interval-error" }[el.id];
      if (errId) setError(el, errId, "");
    });
  });

  // Exposed only to facilitate reproducible QA testing in the browser console.
  window.FVCTrajectoryCalculator = {
    compute: compute,
    adjunctiveInterpretation: adjunctiveInterpretation,
    MDC95: MDC95,
    MDC95Sensitivity: MDC95_SENSITIVITY
  };
})();
