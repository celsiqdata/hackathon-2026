# Moya | Survivor Support Prototype

Moya is a mobile-first prototype for discreet emergency alerts and coordinated survivor support in South Africa. The current working slice records a simulated SOS alert, formats mock dispatches for Neighborhood Watch, SAPS, and Emergency Medical Services, and shows the alert in a responder feed.

> **Prototype only:** dispatches are simulated. This software does not contact real emergency services and is not suitable for real emergencies or survivor casework.

## Current Build

- Browser UI: plain HTML, CSS, and JavaScript, served by FastAPI; responsive for mobile and desktop.
- Native survivor client: React Native + Expo + TypeScript in `apps/survivor-mobile`, reusing the same SOS API.
- API: Python + FastAPI, versioned under `/api/v1`.
- Local demo persistence: SQLite. The production direction remains PostgreSQL for concurrent reservations, auditability, and multi-organization data.
- Browser and OS constraints mean a normal app cannot normally intercept power-button events on Android or iOS; both clients simulate the triple press.
- Triggers: three quick taps on the trigger control, motion shake through browser `DeviceMotionEvent` or Expo Accelerometer, and demo decoy PIN `2580`.
- Quick exit: the browser uses `window.location.replace`; the native client replaces its current screen with a neutral weather view.

Only synthetic data and demo locations are used. Never configure real emergency recipients for this prototype.

## Run Locally

Requirements: Python 3.10 or later.

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
uvicorn services.api.safehub.main:app --reload
```

Open <http://127.0.0.1:8000>. SQLite creates `data/safehub.db` automatically. Set `SAFEHUB_DB_PATH` to use a different local file. The motion trigger and geolocation require a secure browser context; localhost is treated as secure by modern browsers. If location permission is unavailable, the demo fallback location is used.

## Run the Native App

Keep the backend running. For a physical phone, bind the backend to the local network:

```sh
python3 -m uvicorn services.api.safehub.main:app --reload --host 0.0.0.0 --port 8000
```

Then start Expo in a second terminal:

```sh
cd apps/survivor-mobile
cp .env.example .env
npm install
npx expo install expo-location expo-sensors
npm start
```

Scan the Expo Go QR code on a phone on the same network, or press `a`/`i` to launch a simulator. The sample `.env` targets the Android emulator (`10.0.2.2`). Use `http://127.0.0.1:8000` for an iOS simulator or Expo web, and the computer's LAN IP for a physical phone. See [apps/survivor-mobile/README.md](apps/survivor-mobile/README.md) for network and trigger details.

## Demo Walkthrough

1. Open the check-in screen and use the prototype triple-press control three times quickly, press `P` three times, enable shake, or enter `2580` in the private access-code field.
2. The browser or Expo app requests location where available, then posts a timestamp, synthetic Client File Number, status, trigger method, and GPS or fallback location.
3. Open **Response desk**. Confirm the three dispatch records are marked `simulated`, then acknowledge or update the alert status.
4. Open **Support console**, submit a synthetic statement with shelter and counseling needs, and review the reserved bed, booked slot, and simulated provider notices. Adjust bed counts to test no-match behavior.
5. Select **Leave** or press `Escape` to switch to the neutral weather view.

The alert feed is an operational demo, not an authenticated responder console. Do not enter real names, case details, locations, or contact information.

## API Endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/v1/health` | Prototype health and simulation mode. |
| `POST` | `/api/v1/emergency-alerts` | Validate, persist, and mock-dispatch an SOS alert. |
| `GET` | `/api/v1/emergency-alerts` | Read the responder alert feed. |
| `PATCH` | `/api/v1/emergency-alerts/{alert_id}` | Update an alert to `acknowledged`, `responding`, or `resolved`. |
| `POST` | `/api/v1/client-files/{client_file_number}/statements` | Save structured needs and automatically attempt shelter/counseling matching. |
| `GET` | `/api/v1/resources/shelters` | Read demo shelter verification and live bed counts. |
| `PATCH` | `/api/v1/resources/shelters/{shelter_id}/availability` | Update a demo shelter's available bed count. |
| `GET` | `/api/v1/resources/counseling/slots` | Read demo appointment slots and booking status. |
| `GET` | `/api/v1/client-files/{client_file_number}/referrals` | Read referral outcomes for the synthetic Client File Number. |

Request and response details are in [docs/api-contract.md](docs/api-contract.md). The API documentation describes future role-scoped authorization; the current prototype does not implement authentication.

## Architecture and Team Split

- **Thapelo, Module 1:** FastAPI, persistence, dispatch adapters, resource matching and booking engine.
- **Boitumelo, Module 2:** survivor mobile experience, SOS triggers, location handling and quick exit.
- **Sonwabiso, Module 3:** responder feed, statement intake, NGO console and capacity management.

Keep work in each module’s directory and coordinate contract changes in `docs/api-contract.md` before integrating. The current app lives in `services/api/safehub` and `services/api/static`; later slices can add the separate client apps without changing the alert API.

## Stack and Trade-offs

- FastAPI keeps the demo API small and exposes OpenAPI automatically.
- SQLite removes local database setup for the hackathon slice; PostgreSQL is the planned shared environment. Bed and counseling reservations must use database transactions and uniqueness/availability constraints before being enabled.
- Plain browser assets support quick demos; Expo gives the survivor client native location and accelerometer APIs. The responder/support console remains browser-based.
- Dispatch adapters are intentionally mock-only. Real WhatsApp, SAPS, or medical dispatch requires authorized integration agreements, credentials, operational safeguards, and testing outside this prototype.

## POPIA and Safety Notes

Use data minimization, explicit purpose and consent, role-scoped access, encrypted transport/storage, limited retention, and auditable access before handling real cases. Separate identity from operational case identifiers and exclude personal details from logs and analytics. These are engineering goals, not a claim that the prototype is POPIA-compliant. The Client File Number in the demo is synthetic. Browser quick exit changes the visible page but does not erase server records, browser caches, screenshots, or network history.

## Hackathon Pitch Outline

1. **Problem:** a person in danger may not be able to make a visible call, and responders lack a shared handoff.
2. **Demo:** trigger a simulated SOS, show the three mock dispatch receipts, acknowledge it in the responder feed, then quick-exit.
3. **Support flow:** submit a responder statement and route shelter/counseling needs to verified demo capacity.
4. **Takeaway:** one consent-aware workflow can connect discreet access, response, and follow-up; production use depends on verified partners, privacy controls, and real operational integrations.

See [docs/architecture.md](docs/architecture.md), [docs/api-contract.md](docs/api-contract.md), and [docs/pitch-outline.md](docs/pitch-outline.md).

## Delivery Stages

- **Stage 1:** Architecture, API principles, and collaboration baseline.
- **Stage 2:** SOS alert, simulated dispatch, and native Expo client (in progress).
- **Stage 3:** Responder statement and structured needs triage (prototype implemented).
- **Stage 4:** Verified shelter capacity and transactional bed matching (prototype implemented).
- **Stage 5:** Counseling slot matching and booking (prototype implemented).
- **Stage 6:** Authentication, consent, and role-based access.
- **Stage 7:** Offline handover and anonymized reporting.
- **Stage 8:** Partner integration, security review, and deployment readiness.

## Tests

```sh
python3 -m pytest -q
python3 -m unittest discover -s tests -v
cd apps/survivor-mobile && npx tsc --noEmit
```

---

## Hackathon-2026
### **PARTICIPANT AGREEMENT, IP ASSIGNMENT & TERMS OF PARTICIPATION**

**Event:** 16 Days of Activism Technology Hackathon

**Date:** 5 December 2026

**Venue:** Google Centre, George Tabor SWCG, Dube, Soweto

**Organizer:** Celsiq Data (Pty) Ltd ("Celsiq Data")

By registering for, signing into, or participating in the 16 Days of Activism Technology Hackathon (the "Hackathon"), you ("the Participant") agree to be bound by the following terms and conditions:

#### **1. Intellectual Property (IP) Ownership & Assignment**

* **Exclusive Ownership by Celsiq Data:** All concepts, software code, algorithms, user interface (UI/UX) designs, wireframes, prototypes, documentation, data models, and any other deliverables or creative works ("Submissions") developed, conceived, or produced by the Participant—either individually or as part of a team—during the Hackathon shall become the sole and exclusive property of **Celsiq Data**.
* **Assignment of Rights:** To the extent that any rights do not automatically vest in Celsiq Data, the Participant hereby irrevocably assigns, transfers, and conveys to Celsiq Data all worldwide right, title, and interest (including all copyright, patent, trade secret, and moral rights, to the fullest extent permitted under South African law) in and to the Submissions.
* **Existing Platform & No Obligation to Use:** The Participant acknowledges that Celsiq Data owns and operates an existing proprietary platform (Refered to as “ The Platform”) and related infrastructure. Celsiq Data retains the absolute discretion to use, modify, integrate, commercialize, or completely disregard any Submission. Participation in the Hackathon or submission of a solution does **not** guarantee that the Participant's work will be adopted, implemented, or deployed into the existing platform or any future Celsiq Data product.
* **No Royalties or Future Claims:** The Participant waives any right to future royalties, licensing fees, equity, revenue share, or financial compensation beyond any official Hackathon prizes awarded at the event.

#### **2. Originality & Third-Party Materials**

* **Original Work:** The Participant warrants that their Submission is their own original work created during the Hackathon and does not infringe upon the intellectual property, privacy, or proprietary rights of any third party.
* **Open-Source & APIs:** If the Participant incorporates any open-source libraries, frameworks, or third-party APIs, they must declare them upon submission and ensure such components carry permissive licenses (e.g., MIT, Apache 2.0) that do not restrict Celsiq Data’s commercial or proprietary ownership of the overarching solution.
* **No Unauthorized Confidential Data:** Participants must not upload or use confidential, proprietary, or personal data belonging to any university, employer, NGO, or third party.

#### **3. Confidentiality & Non-Disclosure**

* During the Hackathon, Celsiq Data and its collaborating partners (including NGOs and community stakeholders) may share sensitive problem statements, operational workflows, or platform architecture details. The Participant agrees to keep all non-public information confidential and not disclose or exploit it outside the Hackathon.

#### **4. POPIA Consent & Media Release**

* **Protection of Personal Information Act (POPIA):** In compliance with South Africa’s POPIA, the Participant consents to Celsiq Data collecting and processing their personal details (name, contact details, institution, and skill profile) strictly for event administration, judging, prize distribution, and recruitment or networking opportunities related to the Hackathon.
* **Photography & Videography:** The Participant grants Celsiq Data and its event partners permission to photograph, film, and record them during the Hackathon and to use their likeness, voice, and team name in promotional materials, press releases, social media, and impact reports without compensation.

#### **5. Code of Conduct & Disqualification**

* Given the focus of the **16 Days of Activism**, Participants must maintain a respectful, inclusive, and professional environment. Harassment, discrimination, or abusive behavior of any kind will result in immediate disqualification and removal from the venue.
* Celsiq Data reserves the right to disqualify any Participant or team found cheating, plagiarizing, sabotaging other teams, or violating these terms.

#### **6. Judging, Awards & No Employment Relationship**

* **Judging Decisions:** All decisions made by the judging panel—as well as the outcomes of the NGO’s Choice Award—are final and binding.
* **No Employment or Partnership:** Participation in the Hackathon does not constitute an offer of employment, internship, partnership, or joint venture with Celsiq Data, WeThinkCode_, Google, or any participating NGO.

#### **7. Limitation of Liability & Indemnity**

* **Personal Property & Safety:** Participants attend the Hackathon at their own risk. Celsiq Data, the venue hosts (Google Centre / George Tabor SWCG), and event partners accept no liability for any loss, theft, or damage to personal equipment (including laptops and mobile devices) or for any personal injury sustained during the event.
* **Indemnity:** The Participant agrees to indemnify Celsiq Data against any third-party claims arising from the Participant’s breach of these terms (including IP infringement).

#### **8. Governing Law**

* This agreement shall be governed by and construed in accordance with the laws of the **Republic of South Africa**, and any disputes shall be subject to the exclusive jurisdiction of the South African courts.

---

3 Problem Statements. keeping the original three pillars (1. Survivor Access & Live Resource Matching, 2. Inter-Agency Referrals & Offline Case Handover, and 3. Automated Compliance Reporting & Sector-Wide Insights) and merging in both the covert emergency trigger and the persistent Client File Number:

---

### **Problem Statement 1: Safe, Low-Data Survivor Access, Live Resource Matching & Covert Emergency Alerting**

* **The Challenge:** Survivors face two critical access gaps:
1. **Active Emergencies:** In immediate danger, victims are often physically prevented from unlocking their phones, making a voice call, or opening an app—and traditional loud or obvious panic buttons frequently fail or escalate danger.
2. **Ongoing Support:** Survivors seeking help often hit dead phone lines, outdated directories, or shelters at full capacity, wasting critical time and mobile data while frontline NGOs lack a shared way to broadcast live capacity.


* **The Goal:** Build a mobile-first, low-data (or USSD/WhatsApp-integrated) survivor access and triage solution with two core layers:
* **Covert Emergency Trigger:** A silent, hands-free trigger (such as triple-pressing the side/power button or a specific phone shake gesture) that immediately broadcasts a live-location WhatsApp/SMS alert to trusted contacts, local NGO response teams, and emergency services without tipping off an abuser.
* **Live Resource Matching & Browser Safety:** A disguised, quick-exit directory that matches survivors to verified, currently available shelter beds, counseling slots, or legal aid based on location and urgent need.



---

### **Problem Statement 2: Closed-Loop Inter-Agency Referrals (with Persistent Client File Numbers) & Offline Case Handover**

* **The Challenge:** Supporting a survivor rarely stops at one organization—cases move across community-based NGOs, shelters, social workers, clinics, and SAPS. Currently, referrals rely on fragmented phone calls, paper forms, or unverified WhatsApp messages. Without a single shared file identifier, survivors are forced to repeatedly retell their trauma at every new organization, while the referring NGO never knows if the client actually arrived or received care.
* **The Goal:** Build a secure, consent-driven inter-agency referral and handover module anchored by a **unique, persistent Client File Number**. When an organization refers a client, the receiving organization can look up the referral using that Client File Number, update case milestones, and automatically notify the originating NGO upon handover—working reliably in offline or low-connectivity environments (syncing once back online) with strict role-based privacy controls.

---

### **Problem Statement 3: Automated Compliance Reporting & Sector-Wide Impact Insights**

* **The Challenge:** Frontline social workers and NGO administrators spend hours manually compiling monthly and quarterly statistics from paper registers and fragmented spreadsheets to satisfy Department of Social Development (DSD) and donor reporting requirements. This administrative burden pulls capacity away from direct care and leaves the broader sector without aggregated, anonymized trend data to advocate for funding.
* **The Goal:** Create an automated intake-to-reporting pipeline that captures standardized, anonymized case metrics at the point of service (linked to anonymized Client File Numbers) and automatically generates compliant DSD/donor report templates alongside a sector-wide insight dashboard—without exposing personally identifiable survivor data.

---

### **How This Fits Together**

* **1st Statement** covers the **Survivor Side** (covert emergency WhatsApp/SMS trigger + live resource matching + quick-exit safety).
* **2nd Statement** covers the **NGO-to-NGO Handover** (persistent Client File Number + closed-loop referral tracking + offline sync).
* **3rd Statement** covers the **Sector & Reporting Layer** (automated DSD/donor compliance reporting + anonymized sector insights).

---

### **Participant Sign-Off (For Printed Check-In Forms)**

> *I confirm that I have read, understood, and agree to the Terms of Participation and Intellectual Property Assignment above.*
> **Full Name:** ___________________________
> **ID / Student Number:** ____________________
> **Signature:** ____________________________
> **Date:** 5 December 2026

---
