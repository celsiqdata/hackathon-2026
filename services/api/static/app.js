const apiBase = "/api/v1";
const demoClientFileNumber = "SA-DEMO-1042";
const demoFallbackLocation = "Soweto, Gauteng (demo fallback)";
const demoDecoyPin = "2580";
const triggerWindowMs = 1600;
const triggerTimes = [];
let lastAlertAt = 0;
let selectedFeeling = "Okay";

const byId = (id) => document.getElementById(id);

function showDecoyIfRequested() {
  if (new URLSearchParams(window.location.search).get("view") !== "weather") return;
  byId("app-shell").hidden = true;
  byId("weather-decoy").hidden = false;
  document.title = "Local Weather";
}

function setCurrentDate() {
  const date = new Intl.DateTimeFormat("en-ZA", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date());
  byId("current-date").textContent = date.toUpperCase();
}

function setView(viewName) {
  const isResponse = viewName === "response";
  const isSupport = viewName === "support";
  byId("checkin-view").hidden = isResponse || isSupport;
  byId("response-view").hidden = !isResponse;
  byId("support-view").hidden = !isSupport;
  document.querySelectorAll(".nav-link").forEach((button) => {
    const active = button.dataset.view === viewName;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });
  if (isResponse) loadAlerts();
  if (isSupport) loadSupportConsole();
}

function announce(message, isError = false) {
  const target = byId("alert-status");
  target.textContent = message;
  target.classList.toggle("is-error", isError);
}

function getLocation() {
  return new Promise((resolve) => {
    let settled = false;
    let fallbackTimer;
    const finish = (location) => {
      if (settled) return;
      settled = true;
      clearTimeout(fallbackTimer);
      resolve(location);
    };
    const fallback = () => ({ fallback_location: demoFallbackLocation });
    if (!navigator.geolocation) {
      finish(fallback());
      return;
    }
    fallbackTimer = setTimeout(() => finish(fallback()), 900);
    navigator.geolocation.getCurrentPosition(
      (position) => finish({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        fallback_location: demoFallbackLocation,
      }),
      () => finish(fallback()),
      { enableHighAccuracy: false, maximumAge: 30000, timeout: 900 },
    );
  });
}

async function sendEmergencyAlert(triggerMethod) {
  const now = Date.now();
  if (now - lastAlertAt < 8000) return;
  lastAlertAt = now;
  announce("Sending a simulated alert…");

  try {
    const location = await getLocation();
    const response = await fetch(`${apiBase}/emergency-alerts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_file_number: demoClientFileNumber,
        trigger_method: triggerMethod,
        victim_status: "needs_help",
        triggered_at: new Date().toISOString(),
        ...location,
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.detail || "The alert could not be recorded.");
    announce("Test alert recorded. All three demo dispatches are simulated.");
    loadAlerts();
  } catch (error) {
    announce(error.message || "The service is unavailable. Try again when connected.", true);
  }
}

function countTriggerTap() {
  const now = Date.now();
  triggerTimes.push(now);
  while (triggerTimes.length && now - triggerTimes[0] > triggerWindowMs) triggerTimes.shift();
  if (triggerTimes.length >= 3) {
    triggerTimes.length = 0;
    sendEmergencyAlert("triple_press");
  }
}

async function enableShakeTrigger() {
  if (!("DeviceMotionEvent" in window)) {
    byId("shake-help").textContent = "Motion sensing is not supported in this browser.";
    return;
  }
  try {
    if (typeof DeviceMotionEvent.requestPermission === "function") {
      const permission = await DeviceMotionEvent.requestPermission();
      if (permission !== "granted") throw new Error("Motion access was not granted.");
    }
    let lastShakeAt = 0;
    window.addEventListener("devicemotion", (event) => {
      const acceleration = event.accelerationIncludingGravity;
      if (!acceleration) return;
      const magnitude = Math.hypot(acceleration.x || 0, acceleration.y || 0, acceleration.z || 0);
      const currentTime = Date.now();
      if (magnitude > 25 && currentTime - lastShakeAt > 1800) {
        lastShakeAt = currentTime;
        sendEmergencyAlert("shake");
      }
    });
    byId("shake-help").textContent = "Motion trigger enabled on this device.";
  } catch (error) {
    byId("shake-help").textContent = error.message || "Motion access is unavailable.";
  }
}

function createAlertCard(alert) {
  const card = document.createElement("article");
  card.className = "alert-card";

  const header = document.createElement("div");
  header.className = "alert-card-head";
  const detail = document.createElement("div");
  const title = document.createElement("h2");
  title.textContent = `Client File ${alert.client_file_number}`;
  const meta = document.createElement("p");
  meta.className = "alert-meta";
  const time = new Date(alert.triggered_at).toLocaleString("en-ZA", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  meta.textContent = `${time} · ${alert.trigger_method.replaceAll("_", " ")} · ${alert.fallback_location || `${alert.latitude}, ${alert.longitude}`}`;
  detail.append(title, meta);

  const status = document.createElement("span");
  status.className = "status-pill";
  status.dataset.status = alert.status;
  status.textContent = alert.status;
  header.append(detail, status);
  card.append(header);

  const dispatchList = document.createElement("div");
  dispatchList.className = "dispatch-list";
  alert.dispatches.forEach((dispatch) => {
    const chip = document.createElement("span");
    chip.className = "dispatch-chip";
    chip.textContent = `${dispatch.label}: ${dispatch.delivery_status}`;
    dispatchList.append(chip);
  });
  card.append(dispatchList);

  const actions = document.createElement("div");
  actions.className = "alert-actions";
  ["acknowledged", "responding", "resolved"].forEach((nextStatus) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = nextStatus[0].toUpperCase() + nextStatus.slice(1);
    button.disabled = alert.status === nextStatus;
    button.addEventListener("click", () => updateAlertStatus(alert.id, nextStatus));
    actions.append(button);
  });
  card.append(actions);
  return card;
}

async function loadAlerts() {
  const feed = byId("alert-feed");
  try {
    const response = await fetch(`${apiBase}/emergency-alerts`);
    if (!response.ok) throw new Error("Could not load alerts.");
    const alerts = await response.json();
    byId("alert-count").textContent = `${alerts.length} ${alerts.length === 1 ? "alert" : "alerts"}`;
    feed.replaceChildren();
    if (!alerts.length) {
      const empty = document.createElement("p");
      empty.className = "empty-feed";
      empty.textContent = "No alerts in this demo session.";
      feed.append(empty);
      return;
    }
    alerts.forEach((alert) => feed.append(createAlertCard(alert)));
  } catch (error) {
    feed.replaceChildren();
    const message = document.createElement("p");
    message.className = "empty-feed";
    message.textContent = error.message;
    feed.append(message);
  }
}

async function updateAlertStatus(alertId, status) {
  const response = await fetch(`${apiBase}/emergency-alerts/${alertId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!response.ok) {
    announce("Could not update the alert status.", true);
    return;
  }
  loadAlerts();
}

function renderShelters(shelters) {
  const list = byId("shelter-list");
  list.replaceChildren();
  shelters.forEach((shelter) => {
    const row = document.createElement("div");
    row.className = "resource-row";
    const label = document.createElement("div");
    label.className = "resource-name";
    const name = document.createElement("b");
    name.textContent = shelter.name;
    const detail = document.createElement("small");
    detail.textContent = shelter.verified ? "Verified demo provider" : "Not eligible for matching";
    label.append(name, detail);

    const editor = document.createElement("div");
    editor.className = "bed-editor";
    const input = document.createElement("input");
    input.type = "number";
    input.min = "0";
    input.max = "500";
    input.value = shelter.available_beds;
    input.setAttribute("aria-label", `Available beds at ${shelter.name}`);
    const save = document.createElement("button");
    save.type = "button";
    save.textContent = "Save";
    save.setAttribute("aria-label", `Save bed count for ${shelter.name}`);
    save.addEventListener("click", () => updateBedCount(shelter.id, input.value));
    editor.append(input, save);
    row.append(label, editor);
    list.append(row);
  });
}

function renderCounselingSlots(slots) {
  const list = byId("counseling-list");
  list.replaceChildren();
  slots.forEach((slot) => {
    const row = document.createElement("div");
    row.className = "slot-row";
    const detail = document.createElement("div");
    detail.className = "slot-name";
    const name = document.createElement("b");
    name.textContent = slot.provider_name;
    const time = document.createElement("small");
    time.textContent = new Date(slot.starts_at).toLocaleString("en-ZA", {
      dateStyle: "medium",
      timeStyle: "short",
    });
    detail.append(name, time);
    const status = document.createElement("span");
    status.className = "slot-status";
    status.dataset.status = slot.status;
    status.textContent = slot.status;
    row.append(detail, status);
    list.append(row);
  });
}

async function loadSupportConsole() {
  try {
    const [sheltersResponse, slotsResponse] = await Promise.all([
      fetch(`${apiBase}/resources/shelters`),
      fetch(`${apiBase}/resources/counseling/slots`),
    ]);
    if (!sheltersResponse.ok || !slotsResponse.ok) throw new Error("Could not load support capacity.");
    renderShelters(await sheltersResponse.json());
    renderCounselingSlots(await slotsResponse.json());
  } catch (error) {
    byId("shelter-list").textContent = error.message;
    byId("counseling-list").textContent = error.message;
  }
}

async function updateBedCount(shelterId, rawCount) {
  const response = await fetch(`${apiBase}/resources/shelters/${shelterId}/availability`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ available_beds: Number(rawCount) }),
  });
  if (!response.ok) {
    announce("Could not update the demo bed count.", true);
    return;
  }
  loadSupportConsole();
}

function renderStatementOutcome(result) {
  const container = byId("statement-result");
  container.replaceChildren();
  const box = document.createElement("div");
  box.className = "outcome-message";
  const title = document.createElement("b");
  title.textContent = `Statement saved for ${result.client_file_number}`;
  box.append(title);
  ["safe_shelter", "counseling"].forEach((need) => {
    const outcome = result.outcomes[need];
    const line = document.createElement("p");
    const provider = outcome.provider?.name || outcome.slot?.provider_name;
    const outcomeLabel = outcome.status.replaceAll("_", " ");
    line.textContent = `${need === "safe_shelter" ? "Safe shelter" : "Counseling"}: ${outcomeLabel}${provider ? ` · ${provider}` : ""}`;
    box.append(line);
  });
  result.referrals.forEach((referral) => {
    const line = document.createElement("p");
    line.textContent = referral.notification_message;
    box.append(line);
  });
  container.append(box);
}

async function submitStatement(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const fields = new FormData(form);
  const payload = {
    responder_name: fields.get("responder_name"),
    incident_summary: fields.get("incident_summary"),
    needs_safe_shelter: form.elements.needs_safe_shelter.checked,
    needs_counseling: form.elements.needs_counseling.checked,
    legal_aid: form.elements.legal_aid.checked,
    medical_followup: form.elements.medical_followup.checked,
    latitude: fields.get("latitude") === "" ? null : Number(fields.get("latitude")),
    longitude: fields.get("longitude") === "" ? null : Number(fields.get("longitude")),
    fallback_location: demoFallbackLocation,
  };
  try {
    const clientFileNumber = encodeURIComponent(fields.get("client_file_number"));
    const response = await fetch(`${apiBase}/client-files/${clientFileNumber}/statements`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.detail || "Statement could not be saved.");
    renderStatementOutcome(result);
    loadSupportConsole();
  } catch (error) {
    byId("statement-result").textContent = error.message;
  }
}

function initialize() {
  showDecoyIfRequested();
  setCurrentDate();
  document.querySelectorAll(".nav-link").forEach((button) => {
    button.addEventListener("click", () => setView(button.dataset.view));
  });
  document.querySelectorAll(".feeling-option").forEach((button) => {
    button.addEventListener("click", () => {
      selectedFeeling = button.lastElementChild.textContent;
      document.querySelectorAll(".feeling-option").forEach((option) => {
        const selected = option === button;
        option.classList.toggle("is-selected", selected);
        option.setAttribute("aria-pressed", String(selected));
      });
    });
  });
  byId("checkin-button").addEventListener("click", () => {
    byId("checkin-message").textContent = `Private check-in saved: ${selectedFeeling.toLowerCase()}.`;
  });
  byId("request-help").addEventListener("click", () => sendEmergencyAlert("manual_demo"));
  byId("triple-trigger").addEventListener("click", countTriggerTap);
  byId("brand-trigger").addEventListener("click", countTriggerTap);
  byId("shake-trigger").addEventListener("click", enableShakeTrigger);
  byId("pin-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = byId("decoy-pin");
    if (input.value === demoDecoyPin) sendEmergencyAlert("decoy_pin");
    input.value = "";
  });
  document.addEventListener("keydown", (event) => {
    if (event.key.toLowerCase() === "p" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
      countTriggerTap();
    }
    if (event.key === "Escape") window.location.replace("/?view=weather");
  });
  byId("quick-exit").addEventListener("click", () => window.location.replace("/?view=weather"));
  byId("refresh-alerts").addEventListener("click", loadAlerts);
  byId("refresh-support").addEventListener("click", loadSupportConsole);
  byId("statement-form").addEventListener("submit", submitStatement);
}

initialize();