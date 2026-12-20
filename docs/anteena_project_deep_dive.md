# ANTEENA
## Project Deep Dive & Step-by-Step User Guide

**Antenna design workstation · MATLAB link · CST workflow · optional AI tools**  
Prepared 25 October 2026 · Project version in current source: 1.1.0

**Project website:** https://jackreacher007316.github.io/anteena/dashboard/  
**Source repository:** https://github.com/JackReacher007316/anteena  
**Engineering field guide:** https://jackreacher007316.github.io/anteena/dashboard/guide.html

> **Engineering boundary:** Anteena is a dashboard, calculation/demo environment, and integration toolkit. It is not CST Studio Suite, HFSS, a measurement instrument, or a certified design tool. Treat its built-in antenna responses as analytical/illustrative until replaced and validated with trustworthy solver or measurement data.

## Contents
1. Executive summary and intended use
2. What the software contains
3. Architecture: how the pieces communicate
4. Choose a way to run Anteena
5. First session: dashboard, antenna selection, and tuning
6. Generator, optimizer, and report/paper tools
7. AI Review Desk and image classifier
8. Anteena AI Engineering Assistant
9. Connect the dashboard to MATLAB
10. Work with CST Studio Suite and its macros
11. Understand RF plots and engineering metrics
12. Build a trustworthy data/model workflow
13. Privacy, security, limitations, and troubleshooting
14. Project file map and recommended operating checklist

## 1. Executive summary and intended use

Anteena combines a browser-based antenna workstation with local integration components. The dashboard lets a user browse antenna topologies, adjust geometry parameters, view a 3D representation, inspect calculated response readouts, explore example synthesis and optimization tools, review submitted design files, and optionally hand the current dashboard state to MATLAB. The source also contains Python machine-learning/data utilities, MATLAB model and CST automation helpers, example CST macros, a local bridge service, and an Electron Windows desktop wrapper.

A sensible use of the project is as a **learning, prototyping, workflow, and automation aid**:

- Explore how antenna geometry and basic RF quantities are related.
- Produce starting-point geometry/specification ideas, then rebuild and verify them in CST or another licensed full-wave solver.
- Use MATLAB to independently reproduce selected dashboard calculations and check software consistency.
- Export your own validated CST results, build a carefully documented dataset, and evaluate a surrogate model on held-out designs.
- Use the review and AI tools to organize questions and generate workflow suggestions, not to replace engineering judgement.

The current dashboard has 30 topology configurations in its JavaScript source. The visual meter cards and a label such as “surrogate” or “confidence” do not, by themselves, mean that the displayed answer came from a trained, validated ML model. The repository contains sample data and model-artifact files, but users must verify each artifact’s data provenance, target definitions, training split, and independent test performance before relying on it. The field guide explicitly warns that the repository does not supply a validated full-wave RF surrogate or measured data set suitable for engineering claims.

### What Anteena does and does not establish

| Capability | What it can help with | What it does not prove |
|---|---|---|
| Dashboard calculations | Explore parameter changes and illustrative/analytical outputs | CST/HFSS convergence, measured performance, or fabrication readiness |
| MATLAB live link | Recompute dashboard engine values in MATLAB and report value-by-value comparisons | Independent physical validation; both implementations can share assumptions/formula limitations |
| CST macros and MATLAB COM helpers | Start a repeatable automation workflow on a configured Windows PC | That every example macro is ready for every CST version/project or that an unreviewed macro is safe |
| Python ML pipeline | Load tabular antenna data, engineer features, train/evaluate candidate regressors | Credible generalization unless trained on trustworthy data and evaluated without leakage |
| Review Desk | Summarize uploaded material and create clearly labeled estimates/graphs | Extracting reliable S-parameters from a geometry photo or conducting a full-wave simulation |
| Anteena AI | Explain RF concepts, MATLAB/CST workflows, and troubleshooting | Running code, opening CST, measuring an antenna, or returning verified solver results |

## 2. What the software contains

### User-facing components

- **Antenna workstation dashboard:** searchable topology list, category filters, parameter controls, 3D viewport, response charts/readouts, target sliders, and the optimization panel.
- **3D Generator:** parametric synthesis form and a natural-language requirements form; tabs for a model, readings, theory, and a CST macro template; actions for loading the design into the workstation, optimizing, exporting specs, and opening the paper tool.
- **AI Review Desk:** local browser-side document/text/image review, optional estimated reference graphs, Markdown report downloads, an optional user-trained local image classifier, MATLAB handoff, and an opt-in OpenAI vision chat.
- **Anteena AI:** engineering-focused text chat through Firebase AI Logic or the local bridge, with a per-opening consent checkbox and separate optional dashboard-context checkbox.
- **MATLAB Co-Sim panel:** bridge status, one-time browser connector setup information, MATLAB launch/connect, and live-verification state.
- **Research paper studio:** creates draft Markdown/LaTeX-oriented paper material from selected topology/focus/frequency; treat generated text as a draft to verify and rewrite, not as research evidence.
- **Progressive Web App (PWA):** the dashboard can be installed by compatible browsers and uses a service worker to cache the static application shell. Dynamic integrations need a network/local bridge.

### Developer components

- `dashboard/app.js` contains the browser-side antenna configurations, calculation/rendering logic, modals, local bridge discovery, Review Desk, and Anteena AI interactions.
- `dashboard/bridge_server.py` serves the dashboard and a loopback API for MATLAB and AI requests, status, launch requests, classifier training, and classification.
- `desktop/main.js` and `desktop/preload.js` provide the Electron shell, start/stop the bundled local bridge, manage local user data, and expose safe desktop functions. The desktop stores the optional provider key through OS-backed Electron secure storage when available.
- `matlab/` provides dashboard calculation counterparts, live verification, CST connection helpers, plotting, and model/data scripts.
- `cst_scripts/` contains topology builders, parametric sweeps, and result-export examples.
- `python/` contains dataset loading, feature engineering, model training/evaluation and the user-trained antenna-image classifier.
- `tests/` contains Python and JavaScript regression tests for bridge behavior, setup, PWA assets, reference curves, and desktop configuration.

## 3. Architecture: how the pieces communicate

### Browser-only use

The hosted GitHub Pages site is static. It can render the dashboard in the browser, but it cannot start MATLAB or CST processes on the user’s computer. The page can optionally contact a local Anteena bridge on the same PC for MATLAB, local classifier, or configured provider features. A browser permission prompt may appear for local-network access. Users must opt in before sending AI questions/images to OpenAI.

### Native Windows Desktop

The Electron app opens the local dashboard, starts its bundled bridge on the loopback interface (normally `127.0.0.1:8000`), and stops a bridge process it owns when the app exits. Its packaged bridge does not require a separate Python installation. MATLAB and CST are separate vendor products and must be installed/licensed separately. Desktop data is stored under the current user’s application-data area, not the repository checkout. The optional OpenAI key is loaded into the local bridge process and should be saved only with the desktop’s secure key settings.

### MATLAB live-link data path

1. The dashboard serializes the selected topology, parameters, and displayed engine/readout values.
2. The browser posts the current input to the local bridge endpoint `POST /api/matlab/input`.
3. MATLAB’s `live_verify` timer polls `GET /api/matlab/input` for a newer sequence number.
4. `verify_web_input.m`/`antenna_model.m` recomputes and compares values according to the implemented checks and tolerances.
5. MATLAB posts the report to `POST /api/matlab/result`; dashboard status displays the received report.

This confirms data exchange and numerical consistency between the implemented dashboard/MATLAB counterparts. It is not an EM solver run. `live_verify` may fall back to watching `data/user_input.json` when the bridge is unavailable.

### AI data path

The browser posts approved content to the local bridge. The bridge checks request shape, body size, and origin, reads the provider key from the local process environment, and forwards the request to OpenAI. The key is not embedded in the static website and is not sent back in status responses. The local Anteena AI route is a text endpoint; its optional context is a bounded dashboard snapshot, not a file upload. OpenAI access and charges belong to the user’s provider account.

## 4. Choose a way to run Anteena

### Option A — Hosted website (fastest start)

1. Open https://jackreacher007316.github.io/anteena/dashboard/ in a current desktop browser.
2. Wait for the dashboard to load. The site itself does not install software or start MATLAB/CST.
3. Use antenna search, category filters, parameter controls, charts, the Generator, and the Review Desk.
4. For local features, install/start the connector from the MATLAB Co-Sim panel (F4) on the same computer, then allow local-network access if prompted.
5. Keep the bridge running while using MATLAB or the local trained classifier. For real OpenAI features, configure your own provider key in the local bridge/desktop.

A hosted browser session is useful for exploration and PWA installation. It does not have local desktop privileges and cannot launch a vendor program on its own.

### Option B — Anteena Windows Desktop

Use the project’s official GitHub repository/release page for any installer that has actually been published. The current source package version is 1.1.0; a source version number alone does not guarantee a release asset exists. The installer is Windows x64, is unsigned according to the site notice, and MATLAB/CST are not bundled.

1. Download the installer only from the project’s official GitHub Releases page.
2. Verify that the download is the expected Anteena setup executable. If Windows SmartScreen warns, independently confirm you are using the official repository/release before choosing to continue.
3. Run setup. Choose an install location if desired; finish the wizard.
4. Open **Anteena** from the Start menu or desktop shortcut. The local bridge starts automatically.
5. Check the dashboard status bar. If MATLAB is installed, use **CONNECT MATLAB (LIVE)** to begin.
6. Set up optional OpenAI use in **AI Review Desk → desktop API key settings**. Save the key securely; do not paste it into the Anteena AI conversation.

Keep Anteena open when using its local bridge features. Closing the desktop app stops the process it owns. The desktop runs the bridge on the local machine and stores user-specific data in the Windows user profile.

### Option C — Run from a repository checkout

Requires Python and project dependencies where applicable. From the repository root:

```bash
python dashboard/bridge_server.py
```

Open `http://localhost:8000`. For MATLAB, open MATLAB and run:

```matlab
cd('C:\path\to\anteena\matlab');
live_verify
```

To stop the live-link timer from MATLAB:

```matlab
live_verify stop
```

On Windows, `install_live_link.bat` is the repository’s one-time local connector installer. Read `install.ps1`, `install_live_link.bat`, and `dashboard/live_link_setup.py` before running setup, especially in managed or security-sensitive environments. The setup can install/start a background bridge and configure MATLAB startup behavior; `uninstall_live_link.bat` is provided to undo the integration.

## 5. First session: dashboard, antenna selection, and tuning

### Step 1 — Know the screen areas

The main page is arranged like a virtual RF workstation:

1. **Top/menu area:** search, Generator (F2), paper studio (F3), MATLAB Co-Sim (F4), Review Desk, Anteena AI, account, install/download, guide, theme and help.
2. **Status strip:** bridge/MATLAB state plus quick actions to connect MATLAB, open Co-Sim, Generator, paper and search.
3. **Left selector:** search by antenna and filter by broad categories such as planar, wire, aperture, array, wideband, or reflector.
4. **Instrument/3D row:** S11 chart and 3D viewport. Drag to rotate, scroll to zoom; controls toggle rotation and pattern-lobe display.
5. **Parameter rack:** the active topology’s parameter inputs; each topology exposes different controls and ranges.
6. **Readout panel:** the current implementation’s S11-like value, gain, bandwidth, resonant frequency, and uncertainty-style fields.
7. **Optimizer panel:** target controls for S11, gain/directivity and bandwidth, then a button that searches using the app’s configured calculation functions.
8. **Lower research/telemetry panels:** supporting text/summary panels, where available in the viewport.

### Step 2 — Select a topology

Use the sidebar search or category pills, then click a topology. Read its name, description, application, and parameter labels before making changes. If the search is not visible, open global search with **Ctrl+F** or the search control. The 3D object is a visual representation for exploration; do not assume it is a complete, manufacturing-ready CAD model.

### Step 3 — Set reasonable geometry values

For each parameter:

- Read its label and unit (mm, degrees, dimensionless ratio, etc.).
- Start from the provided default and change one or two variables at a time.
- Keep the selected topology’s feed, substrate/material, port, and reference frequency assumptions in mind.
- Avoid values outside the UI’s min/max control range; a valid slider range is not a guarantee that the design is physically practical.
- Record the entire set of inputs for reproducibility before comparing alternatives.

Choose **RE-CALCULATE** or press **Enter** after parameter edits if the page does not update automatically. The chart and readouts redraw from the current JavaScript engine. A move in the S11-like curve or a better scalar score means the built-in calculation changed; it does not mean CST completed a solve.

### Step 4 — Inspect visuals and numbers

- **S11:** lower (more negative) values indicate lower reflected power at the reference plane if the data are real and the reference conditions are known. Built-in chart values may be illustrative.
- **Resonant frequency:** check that it is near the intended operating band, not merely that a curve has a dip.
- **Bandwidth:** verify the threshold (commonly S11 below −10 dB) and contiguous frequency interval before reporting it.
- **Gain/directivity:** confirm the quantity, polarization, angle, frequency, and whether mismatch/loss are included.
- **Uncertainty/confidence badges:** do not interpret UI decorations as statistically calibrated uncertainty without verified model documentation and validation data.
- **3D lobe:** use it as a visualization aid only; it is not a CST far-field export.

### Step 5 — Use target optimization carefully

1. Set the target S11, gain/directivity and bandwidth sliders to plausible goals for a stated band/application.
2. Select **EXECUTE ULTRA-OPTIMIZATION**.
3. Read the baseline/optimized comparison and proposed parameters.
4. Copy/export the candidate spec or apply it to the dashboard.
5. Rebuild the candidate in CST, confirm the actual model parameters and run a solver.
6. Compare the solver result against the dashboard output and record the error.

The optimizer calls the current topology’s local simulation/calculation function. It is not an NSGA-II or Nelder–Mead solver merely because a label says so, and it does not ask CST to solve the candidate. Treat it as a dashboard-side search/illustration until the actual implementation and outputs are validated for your engineering use.

<!-- pagebreak -->

### Worked example: rectangular patch around 2.45 GHz

The figure below is a capture from the running local dashboard using the **PATCH** topology and its displayed default geometry. Numbered callouts identify the controls and outputs used in this walkthrough. The screen uses the dashboard’s own calculator and visualization; the “MEASURED EM RESPONSE” heading is a UI label, not evidence that an instrument or CST solver measured these values.

![Running Anteena dashboard with one patch-antenna design selected and annotated controls](images/anteena-dashboard-patch-annotated.png)

**Design values visible in this snapshot:** patch length L = 29.4 mm; patch width W = 38 mm; substrate height H = 1.6 mm; relative permittivity εr = 4.4. The chart marker is near 2.405 GHz at about −24.27 dB. The dashboard readouts in this capture show approximately −24.56 dB minimum S11, 6.58 dBi boresight gain, and 0.031 GHz bandwidth. These are a single dashboard-calculation snapshot, may vary slightly on recalculation, and are not CST or measured results.

| Callout | Where to look | What to do |
|---|---|---|
| 1 | Left topology selector | Confirm PATCH is selected; searching and category filters can find other families. |
| 2 | Geometry parameter rack | Note units and current L, W, H, and εr; change one parameter at a time and keep a record. |
| 3 | S11 chart | Inspect the plotted dip and frequency marker; verify its meaning using solver-exported S-parameters before making claims. |
| 4 | Response readouts | Read the current S11, gain, bandwidth and other outputs as dashboard values only. |
| 5 | MATLAB VERIFY / CST MACRO controls | MATLAB checks software-level agreement; the macro action provides a template. Neither alone means a live full-wave solve has finished. |

**How to reproduce the example:**

1. Open the dashboard and choose **01 · PATCH** in the left topology list.
2. Confirm the displayed parameter values and units. If you change frequency/material assumptions, record the new values.
3. Press **RE-CALCULATE (ENTER)**. Wait for the S11-like curve, 3D view, and readouts to refresh.
4. Record the full geometry and all displayed assumptions. Use the chart/readouts only to understand how this dashboard responds to the chosen input.
5. Click **MATLAB VERIFY** only after MATLAB live link is connected. Read the PASS/FAIL checks as a comparison of implementations.
6. For physical validation, open a copy of your CST project, set the exact geometry/material/feed/port/boundary conditions, run the licensed solver, inspect convergence and export S11/far-field data.
7. Compare the solver output against the dashboard candidate at the same frequency and with the same metric definitions. Keep the CST project and raw data with your notes.

The S11 dip and numerical cards make an example easier to explore, but the acceptance decision belongs to the verified CST model or suitable measurement—not the dashboard screenshot.

## 6. Generator, optimizer, and report/paper tools

### 3D Generator: parametric mode

1. Open **Generator** (F2 or ⚡ button).
2. Keep **Parametric Synthesizer** selected.
3. Choose a topology from the list.
4. Enter the target resonance in GHz or choose a frequency chip (examples include 433 MHz, GPS L1, 2.45 GHz, 5.8 GHz, radar and 28 GHz).
5. Set the desired gain/directivity, dielectric preset and substrate thickness; choose the port reference impedance.
6. Click **GENERATE 3D ANTENNA & COMPUTE READINGS**.
7. Inspect each result tab:
   - **3D CAD Model & Pattern:** rotate, zoom, reset view, switch wireframe/rotation/lobe where supported.
   - **EM Readings & S11:** inspect calculated/illustrative metrics and traces with their units.
   - **Technical Theory & Formulas:** read the formula assumptions, and verify each before using it in a design report.
   - **CST Macro Code:** inspect the generated template. It may set parameters and frequency range, but do not assume it creates a complete project, correct ports/boundaries/materials, or a ready-to-solve design.
8. Use **COPY DESIGN SPECS** or **EXPORT SPEC SHEET (.MD)** to save a record. Use **LOAD INTO CAD WORKSTATION** only to transfer parameters to the dashboard; it does not export a solver-validated CAD model.
9. For a physical design, adapt and run the macro in a copy of a CST project, then inspect the geometry and solver settings.

**Generator screen examples (running local dashboard, one patch design):**

![Anteena Generator showing a generated FR-4 rectangular patch at 2.45 GHz](images/anteena-generator-patch.png)

The screenshot shows a requested 2.45 GHz patch on FR-4 (εr = 4.4), H = 1.6 mm. The local synthesizer displays L = 28.8 mm and W = 37.2 mm and renders a 3D patch/lobe. These are candidate dimensions and dashboard-generated visuals; no CST solve is implied. Change a value, regenerate, and confirm what the tool outputs before carrying the values into CST.

![Generated patch CST macro template in Anteena Generator](images/anteena-generator-cst-macro.png)

The CST Macro Code tab exposes a generated VBA template with parameter declarations, a basic substrate/patch geometry, and frequency range. Treat it as a starting macro: review the full code, correct project-specific units/materials/feed/ports/boundaries and validate geometry in a copied CST project before running a solver.

### Generator: requirements-prompt mode

1. Switch to **AI Requirements Prompt**.
2. Enter the application, band, size constraints, pattern/polarization goals, materials and constraints (for example, “compact 2.45 GHz PCB antenna on FR-4”).
3. A preset prompt can help populate a starting brief, but inspect and edit it.
4. Generate and inspect the resulting suggested specification. It is a locally generated rule/template response, not a provider LLM inference unless explicitly connected in a way shown by the UI; Anteena AI is a separate feature.
5. Treat the output as a concept draft. Check dimensions and performance in a real solver.

<!-- pagebreak -->

### Research paper studio

1. Open **Paper (F3)**.
2. Choose antenna topology, enter the actual application/design focus and frequency band.
3. Use quick prompt chips only as templates; replace them with your real project scope.
4. Generate the draft and inspect technical claims, formulas, citations and numerical values.
5. Use **COPY MARKDOWN**, **BIBTEX / LATEX**, **DOWNLOAD .MD**, or **PRINT / PDF VIEW** as appropriate.
6. Replace placeholders with traceable solver/measurement data, cite original sources, and ensure every reference exists before submission. Never present a generated value or unverified benchmark as an experimental result.

## 7. AI Review Desk and image classifier

### Review a file or design description

1. Open **AI Review Desk** from the menu.
2. Optionally enter target specifications/notes (frequency, material, geometry, S11/gain goal).
3. If you want *illustrative reference graphs* for a geometry/photo, provide the antenna type and center frequency in GHz. Do not use those template curves as real predictions.
4. Upload up to four common image formats, a CST CSV sweep, Touchstone `.s1p`/`.s2p`, or a readable report. The UI enforces a 12 MB per-file limit. Native CST `.cst` projects need to be exported from CST first.
5. To run AI automatically on upload, enable the explicit consent checkbox first. Otherwise, upload to see the local review, then enable consent and select **ANALYZE UPLOADS WITH AI**.
6. Read the report’s identified content, extracted data, limitations and next-step suggestions. Confirm every extracted value against the original source.
7. If you provided CSV or Touchstone sweep data, confirm its units and frequency range; the chart plots supplied S11 data, not an independent simulation. AI image-traced plots are approximate and must be checked against the source.
8. Download the Markdown report or type-detection JavaScript if needed.

![Anteena AI Review Desk with optional CST image, notes, and analysis controls](images/anteena-review-desk-screen.png)

This capture shows the Review Desk before a file is selected. The upload box accepts images, CST CSV/Touchstone exports, DOCX, and readable text. The screenshot is a UI guide only, not an example analysis output. Native `.cst` projects must be exported from CST.

Document/text/image processing is not equivalent to solver analysis. A filename/keyword type guess does not read electromagnetic geometry. A geometry photograph alone cannot reveal reliable S11, gain, efficiency or bandwidth. DOCX extraction relies on a browser library and supported content. Uploaded binaries are not automatically executed.

### Local supervised image classifier (optional)

The local model is a HOG-feature plus RBF-SVM workflow. It is not pretrained on general antenna images, is not a vision-language foundation model and does not predict RF performance.

1. Start Anteena Desktop or the local bridge on the computer where images should remain.
2. Upload a known antenna example in the Review Desk and type its correct class label (for example, `patch`, `Yagi`, `helix`).
3. Select **SAVE EXAMPLE**. The bridge stores labeled images locally, under its configured user-data directory; on a source checkout, the documented dataset path is `data/antenna_images/<type>/`.
4. Collect varied, correctly labeled examples across at least two classes. More representative training data generally helps more than many near-identical images. The project guide specifies a minimum of five images per class for at least two classes as a basic start, not as a guarantee of accuracy.
5. Select **TRAIN MODEL ON THIS PC**. Review any reported class counts and holdout estimate; a small dataset yields a noisy estimate.
6. Upload a new/held-out image and select **CLASSIFY IMAGE WITH TRAINED MODEL**. Compare the top alternatives and confidence-like scores with human review.
7. Keep data and model artifacts backed up privately; model files stay local and are not automatically committed or uploaded.

For a source checkout, install `python/requirements.txt` dependencies and use the classifier training script as documented in the repository. Never use a classifier’s training accuracy as proof of real-world performance; reserve independent test images and avoid near-duplicate leakage.

## 8. Anteena AI Engineering Assistant

Anteena AI connects to a configured provider; it is not the AI session that created this guide and is not a model bundled with Anteena.

### Desktop setup

1. Open Anteena Desktop and go to **AI Review Desk**.
2. In the desktop API key settings, paste your own OpenAI API key and select **SAVE KEY**. Electron uses OS-backed secure storage where available; confirm the UI reports that saving succeeded.
3. Open **Anteena AI** from the menu or use **Ctrl+4**.
4. Read the status and sharing note. If the provider is not configured, Anteena AI cannot make a real provider call.
5. On each Anteena AI opening, check the consent box to authorize sending the question and recent chat messages. Submit with **ASK AI** only when ready.
6. Optionally check **Include current antenna, parameters, selected model, and dashboard-calculated values**. This adds a small snapshot. It is not solver measurement data.
7. Ask focused questions (e.g. “List checks to diagnose a shifted patch resonance; separate substrate effects from feed/port causes”). Verify all suggested calculations and code independently.
8. Use **CLEAR** to remove the visible conversation. Avoid entering confidential designs, personal data, credentials or proprietary content unless allowed by your organization and provider terms.

![Anteena AI consent and optional design-context controls](images/anteena-ai-copilot-consent.png)

The capture shows the per-session consent checkbox unchecked, the optional dashboard-context checkbox unchecked, and the provider status as not configured. No question was sent. On desktop, configure the key securely in Review Desk first; then intentionally enable consent and submit only content you approve sending to OpenAI.

### Browser/source-bridge setup

The general Anteena AI chat has no shared OpenAI key; set `OPENAI_API_KEY` or `ANTENNA_OPENAI_API_KEY` in the local bridge environment if needed. The Image Review Desk can use the shared OpenAI Cloudflare Worker when the owner deploys it, stores the key as a Worker secret, and configures its public endpoint in `dashboard/ai-config.js`. Never place a key in website JavaScript, a URL, repository file, or chat. See `cloudflare/OPENAI_SETUP.md`.

Anteena AI only sends text (plus optional dashboard context) after explicit consent and submission. It does not upload images/files, run MATLAB, open CST or start a solver. For image review, use the separate Review Desk’s explicit image consent setting.

## 9. Connect the dashboard to MATLAB

### Native Desktop: shortest path

1. Install MATLAB on the same Windows PC as Anteena Desktop. Activate it with your institution/account as required.
2. Start Anteena Desktop; wait for the bridge status to settle.
3. Click **CONNECT MATLAB (LIVE)** on the top toolbar or choose **Workstation → MATLAB Co-Simulation** in the native menu.
4. If prompted for a MATLAB installation, check the standard `Program Files\MATLAB\R...` folders. For a custom location, define `MATLAB_EXE` as the full path to `matlab.exe`, then restart Anteena.
5. MATLAB should open the `live_verify` window. Change a topology or parameter in the dashboard and watch the received-input sequence and verification table update.
6. Expand the MATLAB Co-Sim panel to inspect the latest status/checks. A PASS means implemented equations matched within their stated tolerance—not that CST or a measurement was used.
7. Close/hide the verification window as needed. Closing its window may leave the live timer running; use `live_verify stop` in MATLAB to stop it. Quit Anteena when done to stop its owned bridge.

![MATLAB Co-Simulation panel showing the connect action and current disconnected status](images/anteena-matlab-cosim-panel.png)

This screenshot is from the running dashboard with the bridge available but MATLAB absent: the panel explicitly says **NOT CONNECTED** and prompts the user to run `live_verify`. Use it to find the connect action and understand where status/checks appear—not as evidence that a MATLAB session successfully connected. The panel also contains promotional/demo text; read the actual current PASS/FAIL report and validate any speed or accuracy claim independently.

### Hosted website or local source browser

1. On the same PC, install the connector once using the MATLAB panel’s setup/download instruction or repository `install_live_link.bat` (Windows).
2. Start the local bridge; confirm `http://127.0.0.1:8000/api/status` responds locally if troubleshooting.
3. Open the hosted page and choose **CONNECT MATLAB (LIVE)**. If the browser asks for local network access, allow it for the official Anteena page.
4. If blocked, open site settings for the browser and allow local-network access; reload and try again.
5. If port 8000 is occupied, stop the conflicting service or configure a different bridge port according to the setup instructions. For a custom bridge, the page supports a `?bridge=8080` style override; only use a trusted local address.
6. Connect and check the MATLAB live status indicator.

### What is checked

`live_verify.m` exposes `web_input` (latest raw dashboard request) and `web_verification` (the last report) in MATLAB’s base workspace. It shows dashboard/MATLAB comparisons and RF-related plots. The README documents an engine numerical tolerance of approximately `max(1e-9, 1e-6 × value)` and separate looser surrogate-readout tolerances. Always inspect the precise report generated by the checked-out source revision; tolerance passing is software-level comparison only.

### Manual fallback

From the project root, start the bridge with `python dashboard/bridge_server.py`, open its local page at `http://localhost:8000`, and in MATLAB run `live_verify` from the `matlab` folder. Use `live_verify('http://127.0.0.1:8080')` for a custom port or `live_verify stop` to stop. If bridge polling is unavailable, the MATLAB function may read the local `data/user_input.json` fallback.

## 10. Work with CST Studio Suite and its macros

CST automation is distinct from the dashboard-to-MATLAB checker. The COM/ActiveX helpers require Windows, compatible installed/licensed MATLAB and CST, and a working CST automation interface.

### Safer CST process

1. **Protect the original:** duplicate the `.cst` project, preserve a baseline, and use a new output directory.
2. **Open CST first:** load the correct 3D Microwave Studio project and ensure the solver license is available.
3. **Audit the model:** confirm geometry units, frequency units, materials and loss tangent, ports/reference impedance, boundaries/open space, solver, mesh settings, and frequency band.
4. **Connect from MATLAB:**

```matlab
cd('C:\path\to\anteena\matlab');
b = cst_matlab_connect();
% or pass an explicit CST project path:
% b = cst_matlab_connect('C:\path\to\project_copy.cst');
b.isConnected
```

5. If connected, inspect the project parameter names. For example, `patch_length` is only valid if that exact parameter exists in your CST project.
6. In a controlled test, set a parameter, rebuild, run solver, and read the S11 export using the helper methods. The field guide gives this pattern:

```matlab
b.setParameter('patch_length', 25);
b.rebuild();
b.runSolver();
s11 = b.getS11();     % expected columns: frequency_GHz, S11_dB
plot(s11(:,1), s11(:,2)); grid on
```

7. Confirm a real solver run completed and that `1D Results\\S-Parameters\\S1,1` exists before expecting S11 export. A successful helper call is not sufficient evidence if the helper is in a mock/fallback path.
8. Save the project, solver logs/settings, raw exports, exact parameter values, software versions and run date.

### Review macros before execution

Examples include builders such as `build_patch_3d.bas`, `build_dipole_3d.bas`, `build_5g_array_3d.bas`, and sweep files such as `patch_antenna_sweep.bas`, `mimo_antenna_sweep.bas`, `uwb_antenna_sweep.bas`. `export_cst_results.bas` is intended to export S-parameters, far-field data and a CSV summary under the CST project’s `ML_Export` folder.

Before executing any `.bas` macro:

- Open it as text and read the whole macro.
- Check parameter names and whether they match your current project.
- Search for hard-coded directories and replace them with a project-specific path you own.
- Confirm it does not overwrite your baseline or append mismatched rows to an existing CSV.
- Run a single case first; inspect generated geometry and result-tree values.
- Verify S-parameter units, dB convention, frequency axis, far-field definitions and exported headers.
- Back up important projects and keep output file versions clear.

Some examples contain developer-specific paths and demonstration values. The repository’s CST verification demo can use a non-CST fallback and a placeholder comparison curve when live CST is unavailable. Do not quote its displayed accuracy, R², speed-up or sample scalar values as CST-vs-ML benchmark evidence.

## 11. Understand RF plots and engineering metrics

### S-parameters and matching

For a one-port antenna, `S11` is the complex reflection coefficient at the port, often plotted as magnitude in dB: `20 log10(|S11|)`. A more negative value indicates less reflected power at that frequency (with a correctly defined port/reference plane). The often-used `−10 dB` criterion corresponds to about one tenth of incident power reflected, but is only a matching convention. It says nothing by itself about radiated efficiency, radiation pattern, polarization, gain, power handling, or compliance.

### Resonance and impedance bandwidth

Resonance can be identified from an impedance condition or an S11 minimum, but these are not always identical. Specify exactly how your resonance is defined. Impedance bandwidth should include the threshold, the contiguous frequency interval, and absolute or fractional width. For example, state “frequency interval where measured/simulated S11 is below −10 dB,” not just “wide bandwidth.”

### Gain, directivity and efficiency

- **Directivity** describes angular concentration relative to an isotropic radiator; it excludes dissipative loss.
- **Gain** includes radiation efficiency but convention may vary.
- **Realized gain** also accounts for input mismatch.
- **Radiation efficiency** concerns radiated power relative to accepted power; total efficiency also includes mismatch.

Record definition, frequency, direction, polarization, coordinate system and whether values are peak/realized. A good S11 notch does not guarantee high efficiency or desired coverage.

### Reproducible RF result checklist

For every CST or measurement result record: exact geometry and unit system; material/dispersion/loss; feed and port; boundary conditions; solver type and frequency band; mesh and convergence settings; S-parameter reference impedance; far-field setup; software version; raw files; and how the reported metric was extracted. Compare plots from the same design revision and at the same frequency points.

## 12. Build a trustworthy data/model workflow

The repository includes Python data utilities and MATLAB training scripts, as well as sample datasets and stored model files. These are starting assets, not automatically trustworthy engineering evidence. Some loaders can generate synthetic/fallback data when an expected CSV is absent; always check the console, source behavior, input filename and data provenance before training.

### Recommended end-to-end process

1. **Define one task.** Choose a topology, feature vector, target metric(s), units, operating band and valid design region. Do not combine incompatible antenna families without a clear encoding and enough data.
2. **Generate trusted data.** In CST, automate a parameter sweep over the valid design range. Save the CST project and solver configurations for every run. Export the raw S11/far-field/summary data.
3. **Audit the CSV.** Ensure rows map to known designs; remove failed/incomplete solver runs; normalize units; document missing values; detect duplicate/near-duplicate designs; and verify target extraction.
4. **Split before tuning.** Separate training, validation and test data by design or parameter region—not merely random rows from the same sweep if adjacent samples are highly correlated. Keep a final untouched test set.
5. **Preprocess consistently.** Fit scalers/feature transformations on the training split only; apply the same fitted transformations to validation/test. Avoid target leakage and document all engineered features.
6. **Train multiple candidates.** Python `train_pipeline.py` includes regression candidates such as MLP/ANN, SVR, random forest, gradient boosting, Gaussian processes, and optionally XGBoost when available. Check what data it actually loaded and what models were trained.
7. **Evaluate honestly.** Report MAE/RMSE/R² per target on held-out designs; include uncertainty/calibration where appropriate; compare against simple baselines; inspect residuals and error versus frequency/geometry; and test out-of-domain cases.
8. **Use the model only within validated scope.** Flag extrapolation; reject impossible geometry; include applicability limits and a route back to CST for confirmation.
9. **Optimize candidates with the validated model.** Confirm each candidate in the solver. Add the new verified result to data only after checking it.
10. **Archive the experiment.** Keep immutable CSV, model artifact, training script version, random seed, preprocessing objects, train/test split, logs, metrics, and CST project IDs.

A random split can overstate generalization when nearby sweep rows leak into both train and test. A high R² from a synthetic dataset is not evidence of a high-fidelity solver surrogate. Do not use the hardcoded dashboard meter values or demo curves as benchmark measurements.

## 13. Privacy, security, limitations, and troubleshooting

### Data-sharing summary

| Feature | Local/browser behavior | External data sent? |
|---|---|---|
| Dashboard calculations and 3D view | Executed in the browser | Not by those calculations alone |
| MATLAB link | Local bridge and MATLAB on the same computer | No provider call; local network loopback exchange |
| Local image training/classification | Runs through the local bridge; data/model remain on that machine | Not automatically sent to OpenAI |
| Anteena AI | Text sent only after consent and pressing ASK | The configured provider receives recent chat; optional design snapshot only if separately selected |
| Review Desk vision chat | Separate consent gate | Question/context and selected image can be sent to the configured OpenAI Worker after user submits; the key remains server-side |
| Static site authentication | Firebase config is owner-configured public client config | Auth provider handles sign-in; this repo does not implement a design database |

Never store secrets in the repository, browser code, public logs, URLs, or chat. Provider credentials are bearer credentials: protect them, revoke them if exposed, review provider usage and budget limits, and avoid sending sensitive files. Anteena AI’s prompt limits claims but cannot guarantee an AI answer is correct.

### Troubleshooting table

| Symptom | Checks and next action |
|---|---|
| Hosted page opens but MATLAB is offline | Start the local connector on the same PC; allow the official site’s local-network permission; click Connect again. The hosted page cannot launch MATLAB without the local bridge. |
| Desktop says bridge unavailable | Restart Anteena; check port 8000 is not occupied; inspect the user-profile bridge log. Do not kill an unknown process without identifying it. |
| MATLAB not detected | Install MATLAB on the same PC; set `MATLAB_EXE` to full `matlab.exe` path; restart Anteena. |
| MATLAB link shows checks failing | Confirm the chosen antenna and complete parameters are current; inspect MATLAB report and errors; check dashboard/MATLAB code versions match. A failure is a code-consistency issue, not a CST verdict. |
| CST reports not connected | Run Windows MATLAB and licensed CST; open the project; verify COM/ActiveX access and `b.isConnected`; distinguish real COM from fallback/mock behavior. |
| S11 export is empty | Run a real solver; confirm result tree has `S1,1`; check the selected frequency range and export path/units. |
| Results look unusually smooth or fixed | Identify whether the plot is demo/template, formula output, imported CSV or a real CST result. Verify raw data and solver project. |
| Image Review Desk AI says not configured | Deploy the shared Cloudflare Worker, set its `OPENAI_API_KEY` secret, and configure the public endpoint; alternatively use the local bridge or optional per-tab provider key. |
| Provider returns quota/model error | Check provider account billing, selected model permissions and account limits; do not paste key into chat or issue report. |
| Classifier is poor | Add diverse, correct labels; use independent test images; review class balance; retrain; never infer RF performance from image class. |
| SmartScreen warning | Installer is unsigned per project notice. Verify official release/source and your organization’s policy before proceeding. |

## 14. Project file map and recommended operating checklist

### Key files

| Path | Purpose |
|---|---|
| `dashboard/index.html` | Main application page and UI structure |
| `dashboard/app.js` | Topology data, calculations, charts, modals, Anteena AI and bridge wiring |
| `dashboard/style.css` | Workstation and modal styling |
| `dashboard/guide.html` | Web field guide and setup/troubleshooting reference |
| `dashboard/bridge_server.py` | Local dashboard server, MATLAB API, AI proxy, classifier API |
| `desktop/main.js` / `desktop/preload.js` | Electron app lifecycle, bridge, secure key IPC and desktop actions |
| `matlab/live_verify.m` | Dashboard-to-MATLAB polling and verification UI |
| `matlab/antenna_model.m` | MATLAB calculation counterpart for dashboard engines |
| `matlab/verify_web_input.m` | Recompute/compare dashboard inputs and report checks |
| `matlab/cst_matlab_connect.m` | CST COM/ActiveX connection helpers |
| `matlab/cst_matlab_verify.m` | CST/ML demo workflow; contains documented fallback/placeholder limits |
| `cst_scripts/` | Example CST builders, sweeps and export macro |
| `python/data_loader.py` | Load or create antenna data tables; inspect fallback behavior |
| `python/feature_engineering.py` | Scaling and physics-inspired feature utilities |
| `python/train_pipeline.py` | Model training/evaluation pipeline |
| `python/antenna_image_classifier.py` | Local image classifier implementation |
| `tests/` | Regression tests and engine reference fixtures |
| `package.json` | Desktop package scripts/build configuration; current source version 1.1.0 |

### Recommended repeatable session checklist

**Before design exploration**
- [ ] Write the design objective, band, constraints, required polarization/pattern and units.
- [ ] Choose the antenna family and record baseline parameters.
- [ ] Label dashboard-only plots as illustrative/analytical.

**Before CST automation**
- [ ] Duplicate and back up the project.
- [ ] Inspect each macro and replace hard-coded paths.
- [ ] Verify materials, ports, boundaries, solver, mesh and frequency range.
- [ ] Run one case, inspect geometry/results, then expand the sweep.

**Before claiming a result**
- [ ] Save the native CST project and raw exports.
- [ ] Record the exact extraction criterion and units.
- [ ] Check mesh convergence and compare relevant far-field metrics.
- [ ] Distinguish calculated, simulated and measured values.
- [ ] Verify any surrogate on held-out solver cases and stay inside the validated design region.

**Before using AI**
- [ ] Confirm which data will be sent and that consent is checked intentionally.
- [ ] Share only the minimum necessary text/context.
- [ ] Never send keys or protected data.
- [ ] Independently verify equations, code, citations and engineering recommendations.

## Closing perspective

Anteena is most valuable when it makes the engineering workflow clearer and more repeatable: formulate a design, explore parameters, generate an auditable candidate, automate CST carefully, compare solver output with an independently tested model, and preserve all assumptions and raw evidence. The dashboard is an interface and workflow accelerator; the physical design decision still depends on validated electromagnetic simulation and/or measurement.
