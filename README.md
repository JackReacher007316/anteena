# ML-Based Antenna Design & Optimization Framework
### Integrating CST Studio Suite + MATLAB + Python ML

**Live website:** https://jackreacher007316.github.io/anteenahelp/ - the dashboard, hosted on GitHub
Pages and online 24/7 (it does not depend on your PC).

**Connect it to MATLAB on your Windows PC - one command, once:** press `Win`+`R`, paste this line
and press Enter. It installs everything (Python too, if missing), checks MATLAB, and opens the
website; click **Allow** if the browser asks. Details: [Live link](#5-live-link-web-dashboard---matlab-verification).
```
powershell -NoProfile -ExecutionPolicy Bypass -Command "iex ((New-Object Net.WebClient).DownloadString('https://jackreacher007316.github.io/anteenahelp/install.ps1'))"
```

## Project Overview

This project implements a Machine Learning-based surrogate modeling framework for antenna design,
optimization, and parameter prediction. It replaces time-consuming full-wave EM simulations (CST)
with fast ML models, enabling rapid antenna design across multiple antenna types.

## Project Structure

```
anteena/
├── README.md
├── index.html                   # Public website entry (GitHub Pages) -> dashboard/
├── install.ps1                  # One-command Windows setup (Win+R one-liner above)
├── .nojekyll                    # GitHub Pages: serve the files as they are
├── data/
│   ├── raw/                     # Raw CST parameter sweep exports
│   ├── processed/               # Cleaned, normalized datasets
│   └── samples/                 # Pre-built sample datasets
├── cst_scripts/                 # CST VBA macros for automation
│   ├── patch_antenna_sweep.bas
│   ├── mimo_antenna_sweep.bas
│   ├── uwb_antenna_sweep.bas
│   └── export_results.bas
├── matlab/                      # MATLAB ML implementation
│   ├── data_preprocessing.m
│   ├── train_ann.m
│   ├── train_svm.m
│   ├── train_gpr.m
│   ├── train_random_forest.m
│   ├── surrogate_optimizer.m
│   ├── inverse_design.m
│   └── plot_results.m
├── python/                      # Python ML pipeline
│   ├── requirements.txt
│   ├── data_loader.py
│   ├── feature_engineering.py
│   ├── models/
│   │   ├── ann_model.py
│   │   ├── svm_model.py
│   │   ├── rf_model.py
│   │   ├── deep_learning.py
│   │   └── gpr_model.py
│   ├── train_pipeline.py
│   ├── optimizer.py
│   └── evaluate.py
├── dashboard/
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   ├── bridge_server.py         # Serves the dashboard + live link to MATLAB
│   ├── live_link_setup.py       # install / start / stop / status / uninstall of the link
│   └── live_link_bootstrap.py   # download + install in one go (used by install.ps1)
├── matlab/  (live link)
│   ├── live_verify.m            # Live window: dashboard inputs -> MATLAB verification
│   ├── antenna_model.m          # MATLAB implementation of all 30 dashboard EM engines
│   ├── antenna_s11_curve.m      # S11 trace (same model as the dashboard chart)
│   ├── verify_web_input.m       # Dashboard vs MATLAB comparison (PASS / FAIL report)
│   ├── live_link_check.m        # One-shot health check (run by the installer)
│   └── test_antenna_model.m     # Self-test: MATLAB == dashboard for all 30 antennas
├── tests/
│   ├── test_bridge_server.py    # python -m unittest discover -s tests
│   ├── test_live_link_setup.py
│   ├── test_live_link_bootstrap.py
│   ├── gen_engine_reference.js  # node tests/gen_engine_reference.js
│   └── fixtures/engine_reference.json
├── install_live_link.bat        # ONE-TIME: keeps MATLAB connected to the website
├── uninstall_live_link.bat      # undo install_live_link.bat
├── start_live_verification.bat  # 1 double-click: bridge + website + MATLAB live_verify
└── docs/
    └── project_report.md
```

## Supported Antenna Types

| Antenna           | Parameters Optimized                      |
|-------------------|-------------------------------------------|
| Patch/Microstrip  | Length, Width, Substrate er, height       |
| MIMO              | Element spacing, isolation, ECC           |
| UWB / Wideband    | Slot dimensions, ground plane cutout      |
| 5G / mmWave       | Array spacing, element pattern            |
| Fractal           | Iteration level, scale factor             |

## ML Models Implemented

| Model             | Library                        | Use Case                    |
|-------------------|--------------------------------|-----------------------------|
| ANN (MLP)         | MATLAB nntool / PyTorch        | General surrogate modeling  |
| SVR               | MATLAB fitrsvm / scikit-learn  | Small dataset regression    |
| Gaussian Process  | MATLAB fitrgp / scikit-learn   | Uncertainty quantification  |
| Random Forest     | MATLAB TreeBagger / scikit-learn | Feature importance         |
| Deep Learning CNN | PyTorch / TensorFlow           | Complex pattern learning    |

## Workflow

```
CST Parameter Sweep -> Export S-params / Gain Data
        |
   Data Preprocessing (MATLAB/Python)
        |
   ML Model Training (ANN / SVM / GPR / RF)
        |
   Surrogate Model Validation (R2, RMSE, MAE)
        |
   Optimization (GA + ML Surrogate / Bayesian Opt)
        |
   Inverse Design -> Predict Geometry from Specs
        |
   Verify Best Design in CST (Full-wave)
```

## Trained antenna-image classifier

The Review Desk now has an optional **trained image model** backed by the local Anteena bridge. It is a supervised HOG-feature + RBF-SVM classifier; it runs on the user's PC, not GitHub Pages. The repository has no labeled antenna-photo dataset, so it cannot honestly ship with trained weights or claim accuracy yet.

1. Start the local bridge: `python dashboard/bridge_server.py`.
2. In AI Review Desk, upload each example, select its known correct type, and click **SAVE EXAMPLE**. Images are saved only under `data/antenna_images/<type>/` on that PC.
3. Collect at least **5 images for each of at least 2 classes** (varied views/backgrounds are strongly recommended), then click **TRAIN MODEL ON THIS PC**. Or run `python python/train_antenna_image_classifier.py --dataset data/antenna_images` after `pip install -r python/requirements.txt`.
4. Click **CLASSIFY IMAGE WITH TRAINED MODEL**. The model reports a prediction, top alternatives, and a holdout accuracy estimate. Its model files stay under ignored `data/models/` and are not committed.

This is a real supervised model pipeline, not a pretrained foundation model; prediction quality depends on the labeled examples supplied by the owner. The browser-only keyword guess remains a fallback, and an image alone cannot yield an RF/S11 response.

## Anteena Windows desktop software

Anteena now has a native Windows desktop wrapper and an NSIS setup installer. The app opens in its own workstation window, runs the local antenna bridge automatically, keeps antenna datasets/models in the current user's AppData folder, starts/stops its managed bridge with the app, and exposes MATLAB/Review Desk actions in a native menu. The bridge runtime and the local image classifier dependencies are bundled; a separate Python installation is not needed for the installer. MATLAB/CST themselves still need to be installed separately.

The desktop app includes an optional OpenAI API key field in the Review Desk. When saved there, the key is encrypted using Windows OS-backed Electron secure storage and passed only to the local bridge process. The explicit AI consent checkbox is still required before sending questions/images to the provider. Provider charges may apply. Firebase visitor authentication still requires the site owner's Firebase project configuration.

### Download and install

See the live [Anteena Engineering Field Guide](https://jackreacher007316.github.io/anteena/dashboard/guide.html) for installation, MATLAB/CST workflows, tips, and troubleshooting.

**[Download Anteena Setup 1.1.0 for Windows x64](https://github.com/JackReacher007316/anteena/releases/latest/download/Anteena-Setup-1.1.0-x64.exe)**, or use **Download Windows software** in the website menu. Run the downloaded setup, choose an install folder if desired, finish the wizard, then launch **Anteena** from the desktop or Start menu. The installer includes the application and its local bridge; a separate Python installation is not required. Your local datasets and trained models stay in your Windows user profile.

This is a Windows x64 installer. It is unsigned, so Windows SmartScreen may show an unknown-publisher warning; only continue if you trust the download and release source. MATLAB and CST are proprietary vendor applications and are **not** included. Install and activate MATLAB separately on the same PC before connecting it.

### Connect MATLAB from Anteena Desktop

1. Install and activate MATLAB on the Windows PC where Anteena Desktop is installed. MATLAB in its standard `Program Files/MATLAB/R...` location is detected automatically.
2. Launch Anteena Desktop. It starts its bundled local bridge automatically; keep Anteena open while using the live link.
3. Click **CONNECT MATLAB (LIVE)** on the dashboard toolbar (or choose **Workstation → MATLAB Co-Simulation** from the native app menu). The bridge asks MATLAB to open `live_verify`.
4. Change an antenna or a parameter in the dashboard. The live MATLAB window receives the input, recomputes its checks, and reports PASS/FAIL results back to Anteena.

If MATLAB is installed outside the standard location and is not detected, define the Windows `MATLAB_EXE` environment variable as the full path to `matlab.exe`, then restart Anteena. If the bridge cannot start, make sure port 8000 is free and restart the desktop app. MATLAB and Anteena must run on the same PC; the public website by itself cannot launch software on your computer.

For browser-only use, MATLAB still needs a local bridge on that PC. Follow the **MATLAB Co-Sim (F4)** panel in the dashboard for its one-time connector setup. Mobile browsers can install the hosted Progressive Web App, but the native `.exe` is Windows x64 only.

## Optional real AI copilot and vision review

The dashboard's **AI Copilot** provides text chat for antenna/RF, MATLAB, CST workflow, and troubleshooting questions. In desktop version 1.1.0 it is available from the dashboard menu or `Ctrl+4`. When the user checks consent and presses **ASK AI**, Firebase AI Logic sends the recent text conversation to Gemini when configured; otherwise the local bridge remains available. The optional current-design context checkbox sends only the current topology, parameters, model label, and dashboard-calculated values; the Copilot does not upload files/images or execute MATLAB/CST.

The Review Desk's separate vision mode can send a user question and review context—and only after explicit consent, the selected image—to Firebase AI Logic/Gemini when configured. It returns model-generated findings, not solver results. Firebase AI Logic uses the Gemini Developer API without a Gemini provider key in browser source; App Check and Firebase project provisioning are required. Local-bridge and browser-key paths remain available as fallbacks. Provider quotas/charges and data terms apply.

To configure Firebase AI Logic, set the public Firebase Web config and reCAPTCHA v3 App Check site key in `dashboard/ai-config.js`, then enable Firebase AI Logic and App Check for the project. Run `npm run build:firebase-ai` after SDK source changes to regenerate the browser bundle. Public Firebase config is client-visible, not secret; never commit a service-account key or OAuth client secret. For a local OpenAI bridge fallback, set `OPENAI_API_KEY` or `ANTENNA_OPENAI_API_KEY` before starting `python dashboard/bridge_server.py`. Without a configured model route, answers are explicitly labeled as local rule-based assistance.

## Browser AI Review Desk, Uploads & Google sign-in

Open **AI Review Desk** in the dashboard and upload antenna image/file evidence, or optionally add notes. You can select up to four PNG/JPEG/WebP/GIF views together (12 MB combined) so optional vision AI can compare geometry, field plots, and performance plots; image transfer occurs only after the explicit consent checkbox is enabled and the user presses SCAN or ASK. Phone/browser users without a PC bridge can optionally choose OpenAI or Google Gemini and enter their own provider key for a direct request; it remains in tab memory only and goes to that provider from the browser, never to Anteena's server. Do not use this option on a shared device; provider charges apply. Its line/polar charts and recommendations appear in the report and downloadable Markdown. Treat model-rendered graph traces and suggestions as unverified: compare digitized plot points with the source chart and confirm metrics against CST/VNA sweep data. A geometry screenshot alone cannot establish S11, gain, bandwidth, efficiency, or other simulated/measured performance. To add illustrative reference S11 and normalized polar plots for a geometry/photo, enter a free-text antenna type and center frequency (GHz); these generic templates are estimates, not measurements, solver results, or design predictions. A user-supplied CSV frequency/S11 sweep takes precedence and is plotted as supplied. The assistant has two clearly labeled modes: an offline rule-based helper and optional real Firebase AI Logic vision when configured and explicitly enabled, with local bridge/browser-key fallbacks. A keyword classifier estimates type from descriptions, filenames, and readable document/code text (it does not recognize image pixels). The separate local supervised HOG+RBF-SVM model learns antenna-type labels from owner-supplied images only; it is not the vision assistant or an RF-performance predictor, and has no trained weights until the user supplies labeled examples. Files are read locally in the browser (12 MB per-file limit); DOCX extraction uses Mammoth.js. Use **SEND CUSTOM ANALYSIS TO MATLAB** to send written requirements and supplied sweep values to the local MATLAB bridge. Uploaded binaries/source files are not sent to MATLAB.

**Firebase AI Logic setup:** The site now uses Firebase AI Logic (Gemini Developer API) for the shared browser AI route; the earlier Cloudflare Worker code remains in the repository but is not the active frontend route. Fill the public Firebase web configuration and reCAPTCHA v3 App Check site key in `dashboard/ai-config.js`, enable Firebase AI Logic in Firebase Console, register the web app with App Check, and enforce App Check for AI Logic. The site owner must complete these Firebase project steps. No Gemini API key or private service credential belongs in website source.

**Important limits:** Until Firebase AI Logic and App Check are configured, real model calls still use the user's local bridge or optional browser-only BYOK key. Without either configured route, the UI is offline/rule-based. The site also has no generic full-wave solver, file execution, or compiler. The type classifier matches keywords in descriptions, filenames, and extracted text; it does not identify geometry from image pixels. Estimated reference graphs use only the user-provided/inferred antenna label and center frequency with generic template shapes; they do not interpret CST geometry, substrate, feed, or boundaries and must not be used as simulated or measured RF performance. An S11-vs-frequency sweep is plotted from user-provided CSV data. The image silhouette graph describes pixel contrast only. Verify designs with a full-wave CST/HFSS model or measurements before fabrication.

## Visitor accounts (Firebase Authentication)

The dedicated page at `dashboard/login.html` supports email/password account creation and sign-in, password reset, and Google or GitHub sign-in through Firebase Authentication. To activate it, create a Firebase project, enable **Email/Password**, **Google**, and **GitHub** under Authentication providers, add `jackreacher007316.github.io` to authorized domains, and set the public Web config values in `dashboard/ai-config.js`. For GitHub, register the OAuth app using the callback URL shown by Firebase Console; keep the GitHub client secret in Firebase Console, never in this repository. The Firebase Web API key is public client configuration (restrict it to the site domain/API usage in Google Cloud); do not put private service-account credentials in the frontend.

Firebase Auth verifies provider credentials and persists visitor sign-in sessions. New visitors appear in the Firebase Console's Authentication users list. This adds authentication only; it does not create a user database or store antenna files/designs. Until the owner configures Firebase, the dedicated login page explains that authentication is not configured and disables sign-in actions.

## Quick Start

### 1. Generate Data from CST
Run the VBA macro: cst_scripts/patch_antenna_sweep.bas

### 2. Train ML Models in MATLAB
```matlab
cd matlab/
data = data_preprocessing('../data/processed/patch_data.csv');
model = train_ann(data);
```

### 3. Train ML Models in Python
```bash
cd python/
pip install -r requirements.txt
python train_pipeline.py --antenna patch --model all
```

### 4. Run Optimization
```matlab
surrogate_optimizer('patch', model, -15, 7)
```

### 5. Live link: Web dashboard -> MATLAB verification
Whatever you set in the dashboard (antenna type, ML model, every slider) shows up in
MATLAB immediately. MATLAB re-computes the design on its own and checks every number
the dashboard displays, then sends its verdict back to the dashboard.

**Windows - one command, then it stays connected.** Press `Win`+`R`, paste the line from the
top of this README (also on the website: MATLAB panel, F4, **COPY INSTALL COMMAND**) and press
Enter. `install.ps1` finds Python 3 (or installs it with winget), downloads the PC connector to
`%USERPROFILE%\anteena-live` (your own checkout is not touched), stops an old bridge on port 8000
and runs the setup below. Running it again updates everything.

**Same setup from a checkout of this repository:** double-click `install_live_link.bat`
(needs Python 3). It:
1. starts the bridge now and at every Windows log-in, in the background - no window,
   no admin rights (registry `HKCU\...\Run`, value `AnteenaMatlabBridge`);
2. runs a one-time check inside MATLAB (`live_link_check`: MATLAB reproduces all 30
   engines, MATLAB reaches the bridge) and adds a small marked block to MATLAB's
   `startup.m`, so every MATLAB session opens the web-input panel and live verifier;
3. opens the website, which connects to the bridge and starts the MATLAB live window.

After that you only open the website. When it finds the bridge and MATLAB is not linked,
it starts MATLAB once (switch this off with the checkbox in the MATLAB panel, F4).
Closing the MATLAB window only hides it: the link keeps running, and **CONNECT MATLAB**
(or `live_verify` in MATLAB) brings the window back. `live_verify stop` ends the link.
Undo everything: `uninstall_live_link.bat`. Check what runs:
`python dashboard/live_link_setup.py status`.

**Without the setup:** `start_live_verification.bat` starts the bridge (if it is not
running yet), opens the website and asks the bridge to start MATLAB with `live_verify`.

**Automatic open when MATLAB starts in this project:** the repository-root `startup.m` adds
`matlab/` to the path and opens the panel. Set MATLAB's Current Folder to this repository root
when launching MATLAB. This project-local hook doesn't modify MATLAB's global startup settings;
to make it open from any starting folder, run `install_live_link.bat` once, which adds the panel
to your MATLAB user startup hook.

**Manual start:**
```bash
python dashboard/bridge_server.py        # then open http://localhost:8000
```
```matlab
cd matlab
live_verify                              % Dashboard input verification window
antenna_web_panel                        % Dynamic antenna/parameter panel with S11 reference plot
```
`antenna_web_panel` imports the latest `data/user_input.json` immediately, then watches for
website changes once per second. It displays the selected antenna and its full parameter set;
click **UPDATE MATLAB MODEL & GRAPH** to recompute the MATLAB analytical reference. This is not
a CST/HFSS full-wave solver. You can edit the displayed values locally as well.

You can also click **CONNECT MATLAB (LIVE)** in the dashboard, which asks the bridge to
start MATLAB for you. If MATLAB is not in a standard location, set the `MATLAB_EXE`
environment variable first.

**From the public website** (https://jackreacher007316.github.io/anteenahelp/): MATLAB still
runs on your PC, so the hosted page talks to the bridge on your own machine.
1. The bridge must run on your PC: `install_live_link.bat` (once), or
   `start_live_verification.bat`, or `python dashboard/bridge_server.py`.
   No copy of the repository on that PC? The MATLAB panel (F4) has a **download ZIP**
   link for the PC connector.
2. Open the website and click **CONNECT MATLAB (LIVE)**. If the browser asks to allow
   access to devices on your local network, click **Allow**. Blocked it by mistake? Click
   the icon left of the address bar > Site settings > allow local network access.
3. The page finds the bridge at `http://127.0.0.1:8000`, asks it to start MATLAB, and
   then works exactly like the local dashboard. It remembers the bridge, so the next
   visit connects without a click. An old bridge (from before the live link) is flagged
   as `OLD BRIDGE ON THIS PC - UPDATE IT`.

Other port: open the site with `?bridge=8080` (or `?bridge=http://127.0.0.1:8080`).
Forget the remembered bridge: `?bridge=off`. Only your own PC or local network is
accepted as a bridge address. The bridge answers browser requests only from the public
website and from `http://localhost:<port>` pages. To allow another site, run
`--allow-origin https://example.org` or set `BRIDGE_ALLOW_ORIGINS`.

**What you get in MATLAB**
- **A window** called "Web Dashboard -> MATLAB Live Verification". It shows:
  - the received inputs;
  - MATLAB's S11 trace next to the dashboard's ML prediction;
  - RF figures (VSWR, |Gamma|, return/mismatch loss, the -10 dB band);
  - a check table: dashboard value | MATLAB value | error | tolerance | PASS/FAIL.
- **Workspace variables** `web_input` (the raw dashboard input) and `web_verification`
  (MATLAB's report). Both refresh on every change.
- **The verdict back in the dashboard.** The status strip shows the real link state, for
  example `MATLAB (R2026b): LIVE ✓ #12 PASS 10/10`. The MATLAB modal (F4) lists every check.

**How the checks work**
| Check | Compares | Tolerance |
|-------|----------|-----------|
| Engine | Every number from the dashboard EM engine vs `antenna_model.m` | max(1e-9, 1e-6 x value), i.e. exact |
| ML surrogate | The ML prediction displayed (S11, Gain, Fr, BW) vs MATLAB | 1 dB, 0.5 dB, 1 % (>= 10 MHz), 5 % (>= 20 MHz) |

**Useful commands**
- `live_verify('http://127.0.0.1:8080')`: use a bridge on another port.
- `live_verify stop`: stop the link and close the window.
- `test_antenna_model`: proves MATLAB reproduces all 30 dashboard engines.

If the bridge is not running, `live_verify` watches `data/user_input.json` instead.

Bridge API (used by the dashboard and MATLAB; POST bodies must be `application/json`):
- `POST /api/matlab/input`: the dashboard pushes an input.
- `GET /api/matlab/input?since=<seq>&client=matlab`: MATLAB polls for new input.
- `POST /api/matlab/result`: MATLAB posts its verification.
- `GET /api/status`: the real link state.
- `POST /api/matlab/launch`: starts MATLAB with `live_verify` - once: while MATLAB is
  starting it answers `starting`, and when MATLAB is already linked it answers
  `already_connected` and asks `live_verify` to bring its window back.
- One bridge per port: a second copy notices the running one and exits. Without a console
  (pythonw) the bridge logs to `data/bridge.log`.

Tests: `python -m unittest discover -s tests`. After changing an engine formula, re-run
`node tests/gen_engine_reference.js` and `test_antenna_model` in MATLAB.

## Expected Performance

| Model     | R2 Score | RMSE (dB) | Training Time |
|-----------|----------|-----------|---------------|
| ANN       | ~0.97    | ~0.3      | ~30s          |
| SVR       | ~0.95    | ~0.5      | ~10s          |
| GPR       | ~0.96    | ~0.4      | ~45s          |
| RF        | ~0.94    | ~0.6      | ~15s          |
| Deep CNN  | ~0.98    | ~0.2      | ~2 min        |
