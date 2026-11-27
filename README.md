# AETHER ACOUSTICS v5.0

**Nordic Studio Speaker Placement SBIR CAD Floorplan, Stereo Imaging Precision & `.NET 10` Acoustic Monorepo**

Live Studio Showcase: **[https://tvt987.github.io/aether-acoustics/](https://tvt987.github.io/aether-acoustics/)**  
OpenAPI 3.1 Contract: **[docs/openapi.yaml](docs/openapi.yaml)** | Architecture Decisions: **[ADR-001](docs/ADR-001-Sabine-Eyring-Room-Acoustics-And-Biquad-DSP.md)** · **[ADR-002](docs/ADR-002-Idempotent-Bespoke-Build-Reservation.md)**

Engineered by **Truong Van Tinh (`tvt987`)** — uniting Nordic-Industrial audiophile hardware craftsmanship (inspired by Bang & Olufsen, Genelec, and Dieter Rams) with interactive 2D Speaker Placement & SBIR CAD physics, Cardas Golden-Ratio optimization, Helmholtz room standing-wave physics, Audio EQ Cookbook biquad DSP synthesis, code-split WebGL2 3D rendering in both Obsidian Studio & Alabaster Daylight Gallery themes, and a production `.NET 10` Minimal API.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Client["Browser Client (React 19 + TypeScript + Vite 6)"]
        UI["Nordic Studio UI\n(Obsidian & Alabaster Gallery · 59.67 kB Entry JS)"]
        Stage3D["Lazy Three.js PBR 3D Stage\n(ACESFilmic + RoomEnvironment + Daylight Sync)"]
        RoomLab["Lazy Room Standing-Wave Lab\n(Helmholtz + Sabine/Eyring + Bolt)"]
        SbirCad["Lazy Speaker Placement SBIR CAD\n(2D Draggable Blueprint + Cardas + ITD)"]
        WebAudio["Native Web Audio DSP Engine\n(Biquad + Convolver + HRTF)"]
    end

    subgraph Edge["Edge & Static Gateway"]
        Nginx["NGINX 1.27 Alpine\nStrict CSP + Immutable Assets + /api Proxy"]
    end

    subgraph Backend[".NET 10 Acoustic DSP & Build API (v5.0.0)"]
        Catalog["GET /api/v1/speakers\nReference Driver Catalog"]
        RoomApi["POST /api/v1/acoustics/room-analyze\n6-Octave RT60 + Top 10 Modes + Auto-EQ"]
        SbirApi["POST /api/v1/acoustics/placement-sbir\nSBIR Nulls + 60° Stereo + ITD + Cardas cm"]
        DspApi["POST /api/v1/dsp/biquad-response\n31-Band ISO 1/3-Octave Cascade"]
        BuildApi["POST /api/v1/builds/reserve\nIdempotent Serialized Slot Lock"]
    end

    subgraph Data["Production Data Tier (Docker Compose)"]
        PG[("PostgreSQL 16\nReservations & Serial Ledger")]
        Redis[("Redis 7\nIdempotency Cache & Rate State")]
    end

    UI --> Stage3D
    UI --> RoomLab
    UI --> SbirCad
    RoomLab -- "Sync Auto-EQ" --> WebAudio
    Client --> Nginx
    Nginx --> Catalog
    Nginx --> RoomApi
    Nginx --> SbirApi
    Nginx --> DspApi
    Nginx --> BuildApi
    BuildApi --> PG
    BuildApi --> Redis
```

---

## Core Engineering Pillars

### 1. Interactive Speaker Placement & SBIR 2D CAD Studio (`src/engines/speakerPlacementEngine.ts` + lazy `SpeakerPlacementLab.tsx`)
- **Pointer-Draggable 2D Top-Down Listening Room Blueprint**: Adjust room width (`3.5–7.5m`), length (`4.0–9.0m`), front-wall distance (`d_front`), side-wall distance (`d_side`), toe-in angle (`0°–35°`), and listener sweet-spot position directly on the SVG architectural CAD or via precision sliders.
- **Exact Acoustic Boundary Physics**:
  - **Quarter-Wave SBIR Cancellation Nulls**: $f_{\text{null}} = \frac{c}{4 d}$ computed independently for front and side boundaries with spherical path-length reflection attenuation and baffle-step directivity roll-off.
  - **Cardas Golden-Ratio Placement Solver (`0–100`, `A+`–`D`)**: 1-click **"Optimize Cardas Golden-Ratio Placement"** shifts both primary front and side SBIR nulls cleanly out of the critical `80–250 Hz` upper-bass punch band with non-overlapping $\phi = 1.618$ boundary stagger and an exact `60.0°` equilateral stereo triangle.
  - **Stereo Imaging Symmetry & Inter-Aural Time Delay (ITD `ms`)**: Live Law-of-Cosines apex geometry, directional toe-in convergence rays, signed/unsigned ITD ($\text{ITD} = \frac{|r_R - r_L|}{c} \times 1000$), rear-wall clearance telemetry, and live `30–400 Hz` SVG Acoustic Frequency Dip Curve overlaid with the Cardas target curve.
  - **Exact cm Placement Blueprint & JSON Export**: Outputs millimeter-accurate Left/Right/Listener `(x, y)` coordinates in centimeters matching the `.NET 10` backend solver.

### 2. Room Axial Standing-Wave & Acoustic Treatment Optimizer (`src/engines/roomAcousticsEngine.ts` + lazy `RoomAcousticsLab.tsx`)
- **Helmholtz Standing-Wave Modes** ($f_{n_x,n_y,n_z} = \frac{c}{2}\sqrt{(n_x/L)^2 + (n_y/W)^2 + (n_z/H)^2}$), **6-Octave Sabine & Norris-Eyring RT60**, **Schroeder Crossover ($f_s$)**, **Bolt Area Ratio Grading (`A+`–`D`)**, deterministic **Auto-Optimize Panels** targeting the `0.25s–0.45s` Mastering Band, and **Auto-Correction IIR Parametric EQ** synced directly into the Web Audio DSP Lab.

### 3. Production `.NET 10` Acoustic DSP & Custom Build API (`backend/`)
Built with strict `net10.0`, `Nullable=enable`, `TreatWarningsAsErrors=true`, Clean Domain separation (`Aether.Domain` + `Aether.Api` + `Aether.Api.Tests`), RFC 7807 `ProblemDetails`, and hardened security headers:

| Method & Route | Description | Key Guarantees |
|---|---|---|
| `GET /health` | Liveness probe & runtime telemetry (`v5.0.0`) | `200 OK` JSON + hardened security headers |
| `GET /api/v1/speakers` | Acoustic catalog (`?category=` filter) | Driver specs, sensitivity `dB/W/m`, impedance, pricing |
| `POST /api/v1/acoustics/room-analyze` | 6-band Sabine/Eyring RT60, top 10 modes, $f_s$, Bolt score, Auto-EQ | Strict bounds validation (`400 ProblemDetails`) |
| `POST /api/v1/acoustics/placement-sbir` | Front/side SBIR nulls, 60° equilateral error, ITD ms, Cardas score, 36-pt dip curve & optimal cm coordinates | Closed-loop verified bounds & non-overlapping Cardas cm solver |
| `POST /api/v1/dsp/biquad-response` | Cascaded Audio EQ Cookbook magnitude (dB) & phase across 31 ISO 1/3-octave bands | Nyquist guard + Jury-stable normalized IIR coefficients |
| `POST /api/v1/builds/reserve` | Idempotent bespoke serialized build slot reservation (`Idempotency-Key` required) | Atomic race lock: `1× 201 Created` + `9× 409 Conflict` under 10-way parallel contention |

### 4. Alabaster Daylight Gallery & Obsidian Studio Modes + Code-Split 3D PBR Stage
- **Theme-Synced Architectural Showroom**: Circular View-Transitions toggle smoothly switches between **Atelier Obsidian** and **Alabaster Daylight Gallery** — synchronizing WCAG-tuned burnished brass/emerald/cerulean accents, museum plinth card depth, CAD viewport paper surfaces, and auto-syncing the lazy Three.js 3D hardware stage into sunlit Gallery Daylight lighting.
- **Security & Ergonomics**: Strict Content-Security-Policy & `Referrer-Policy: strict-origin-when-cross-origin`, real MBBank VietQR bespoke reservation (`970422`), zero `dangerouslySetInnerHTML`/`innerHTML`/`eval`, zero custom mouse cursors, zero UI emojis, and full `EN / VI` localization.

---

## Verified 4-Gate Engineering Benchmarks

| Verification Gate | Command / Target | Verified Result |
|---|---|---|
| **Gate 1 — Frontend Unit Tests** | `npm test` (Vitest) | **110 / 110 passed** (`9` test suites, including `25` new SBIR & Cardas placement physics tests + `26` room physics tests) |
| **Gate 2 — Production Bundle Split** | `npm run build` (`tsc -b && vite build`) | **0 errors** — Initial entry `index.js` **`59.67 kB` (`19.46 kB gzip`)** (`< 75 kB`); lazy `SpeakerPlacementLab` `44.59 kB` (`11.08 kB gzip`); lazy `RoomAcousticsLab` `26.34 kB`; lazy `three` `479.54 kB` (`120.07 kB gzip`) |
| **Gate 3 — `.NET 10` Backend Suite** | `dotnet test backend/Aether.sln` | **39 / 39 passed** (`0` warnings, `0` errors under `TreatWarningsAsErrors=true`), including `14` new `/api/v1/acoustics/placement-sbir` integration tests & 10-way build slot race test |
| **Gate 4 — Headless Playwright E2E** | `vite preview` @ `1440x900` & `390x844` | **`0` console errors · `0` page errors · `0` failed requests · `0px` horizontal overflow**; live SBIR baseline (`34/100`, `112.8 / 107.2 Hz`, `0.63 ms` ITD) -> Cardas Optimize (`98/100 A+`, `39.9 / 65.0 Hz`, `0.00 ms` ITD, `60.0°` triangle), Room RT60 (`2.33s` -> `0.34s`), Alabaster/Obsidian toggle & Strict CSP verified |

---

## Quick Start

### Run Full Stack with Docker Compose (`web` + `api` + `postgres` + `redis`)
```bash
docker compose up --build
# Frontend + NGINX API Gateway: http://localhost:8080
# .NET 10 Acoustic DSP API:     http://localhost:5080/health
```

### Local Development & Test Verification
```bash
# 1. Frontend (Node 22+)
npm ci
npm test
npm run build
npm run preview

# 2. .NET 10 Backend (.NET SDK 10.0+)
dotnet test backend/Aether.sln
dotnet run --project backend/src/Aether.Api/Aether.Api.csproj
```

---

## Repository Structure

```text
aether-acoustics/
├── src/
│   ├── components/
│   │   ├── SpeakerPlacementLab.tsx     # Lazy v5.0 Interactive 2D SBIR CAD & Cardas Optimizer
│   │   ├── RoomAcousticsLab.tsx        # Lazy v4.0 Standing-Wave & Sabine/Eyring Optimizer
│   │   ├── AetherStage3D.tsx           # Lazy Three.js PBR 3D Hardware Monolith
│   │   ├── SpatialAuditionLab.tsx      # Lazy Web Audio DSP, HRTF Radar & THD Suite
│   │   └── ...                         # Configurator, Anatomy, Gallery & Lazy Drawers
│   ├── engines/
│   │   ├── speakerPlacementEngine.ts   # Quarter-Wave SBIR, Cardas Golden Ratio & ITD Physics
│   │   ├── roomAcousticsEngine.ts      # Helmholtz, Sabine/Eyring, Bolt & Audio EQ Cookbook
│   │   └── __tests__/                  # 110 deterministic Vitest unit tests
│   └── types/studio.ts                 # Lightweight shared 3D studio union types
├── backend/
│   ├── Aether.sln
│   ├── Directory.Build.props           # net10.0, Nullable=enable, TreatWarningsAsErrors=true
│   ├── Dockerfile                      # Multi-stage .NET 10 SDK -> non-root ASP.NET runtime
│   ├── src/Aether.Domain/              # Room Physics, SBIR Placement, Biquad DSP & Reservations
│   ├── src/Aether.Api/                 # Minimal API endpoints, validation & security headers
│   └── tests/Aether.Api.Tests/         # 39 xUnit + WebApplicationFactory<Program> tests
├── docs/
│   ├── openapi.yaml                    # OpenAPI 3.1.0 contract matching all live v5.0 routes
│   ├── ADR-001-Sabine-Eyring-Room-Acoustics-And-Biquad-DSP.md
│   └── ADR-002-Idempotent-Bespoke-Build-Reservation.md
├── Dockerfile                          # Multi-stage Node 22 -> NGINX 1.27 Alpine
├── nginx.conf                          # Strict CSP, immutable assets & /api reverse proxy
└── docker-compose.yml                  # web + api + postgres:16-alpine + redis:7-alpine
```
