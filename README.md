# AETHER ACOUSTICS v4.0

**Full-Stack Acoustic DSP, Room Standing-Wave Physics & 3D Studio Flagship Monorepo**

Live Studio Showcase: **[https://tvt987.github.io/aether-acoustics/](https://tvt987.github.io/aether-acoustics/)**  
OpenAPI 3.1 Contract: **[docs/openapi.yaml](docs/openapi.yaml)** | Architecture Decisions: **[ADR-001](docs/ADR-001-Sabine-Eyring-Room-Acoustics-And-Biquad-DSP.md)** · **[ADR-002](docs/ADR-002-Idempotent-Bespoke-Build-Reservation.md)**

Engineered by **Truong Van Tinh (`tvt987`)** — uniting Nordic-Industrial audiophile hardware craftsmanship (inspired by Bang & Olufsen, Teenage Engineering, and Dieter Rams) with real Helmholtz room-mode physics, Audio EQ Cookbook biquad DSP synthesis, code-split WebGL2 3D rendering, and a production `.NET 10` Minimal API.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Client["Browser Client (React 19 + TypeScript + Vite 6)"]
        UI["Nordic-Industrial Studio UI\n(59.09 kB Initial Entry JS)"]
        Stage3D["Lazy Three.js PBR 3D Stage\n(ACESFilmic + RoomEnvironment)"]
        RoomLab["Lazy Room Standing-Wave Lab\n(Helmholtz + Sabine/Eyring + Bolt)"]
        WebAudio["Native Web Audio DSP Engine\n(Biquad + Convolver + HRTF)"]
    end

    subgraph Edge["Edge & Static Gateway"]
        Nginx["NGINX 1.27 Alpine\nStrict CSP + Immutable Assets + /api Proxy"]
    end

    subgraph Backend[".NET 10 Acoustic DSP & Build API"]
        Catalog["GET /api/v1/speakers\nReference Driver Catalog"]
        RoomApi["POST /api/v1/acoustics/room-analyze\n6-Octave RT60 + Top 10 Modes + Auto-EQ"]
        DspApi["POST /api/v1/dsp/biquad-response\n31-Band ISO 1/3-Octave Cascade"]
        BuildApi["POST /api/v1/builds/reserve\nIdempotent Serialized Slot Lock"]
    end

    subgraph Data["Production Data Tier (Docker Compose)"]
        PG[("PostgreSQL 16\nReservations & Serial Ledger")]
        Redis[("Redis 7\nIdempotency Cache & Rate State")]
    end

    UI --> Stage3D
    UI --> RoomLab
    RoomLab -- "Sync Auto-EQ" --> WebAudio
    Client --> Nginx
    Nginx --> Catalog
    Nginx --> RoomApi
    Nginx --> DspApi
    Nginx --> BuildApi
    BuildApi --> PG
    BuildApi --> Redis
```

---

## Core Engineering Pillars

### 1. Room Axial Standing-Wave & Acoustic Treatment Optimizer (`src/engines/roomAcousticsEngine.ts` + lazy `RoomAcousticsLab.tsx`)
- **Interactive Enclosure & Treatment Controls**: Real-time sliders for `Length (3.0–10.0m)`, `Width (2.5–8.0m)`, `Height (2.4–4.5m)`, 3 surface absorption presets (`Bare Concrete`, `Timber Living Room`, `Treated Mastering Suite`), and acoustic panel counts (`Bass Traps 0–16`, `Broadband Absorbers 0–24`, `QRD Diffusers 0–16`) plus deterministic **Auto-Optimize Panels** targeting the `0.25s–0.45s` Mastering Band.
- **Exact Acoustic Physics**:
  - **Helmholtz Standing-Wave Modes**: $f_{n_x,n_y,n_z} = \frac{c}{2}\sqrt{(n_x/L)^2 + (n_y/W)^2 + (n_z/H)^2}$ across Axial and Tangential harmonics up to `300 Hz` with degenerate modal clustering detection.
  - **Dual Sabine & Norris-Eyring 6-Octave RT60 (`125Hz–4kHz`)**: Exponential surface-replacement panel damping guarantees universal $RT_{60,\text{Eyring}} \le RT_{60,\text{Sabine}}$ and strict monotonic drop with added panels.
  - **Schroeder Crossover Frequency**: $f_s = 2000\sqrt{RT_{60}/V}$ separating modal vs diffuse sound fields.
  - **Bolt Area Room-Ratio Grading (`A+`–`D`)**: Ray-cast polygon check against Richard H. Bolt's (1946) optimal ratio envelope with cubic/degenerate ratio penalties.
  - **Auto-Correction IIR Parametric EQ**: Synthesizes 3–5 surgical peaking cuts (`-2.0` to `-9.5 dB`, `Q 4.0–10.0`) using exact Robert Bristow-Johnson Audio EQ Cookbook coefficients — syncable live into the Web Audio DSP Lab or exportable as `.JSON`.
- **Dual Responsive Inline SVG Plots**: Standing-wave mode spectrum (`20Hz–300Hz` log axis) overlaid with the live cascaded biquad Auto-EQ curve, paired with the 6-octave before/after Sabine & Eyring RT60 curve against the shaded `0.25s–0.45s` Mastering Band.

### 2. Production `.NET 10` Acoustic DSP & Custom Build API (`backend/`)
Built with strict `net10.0`, `Nullable=enable`, `TreatWarningsAsErrors=true`, Clean Domain separation (`Aether.Domain` + `Aether.Api` + `Aether.Api.Tests`), RFC 7807 `ProblemDetails`, and hardened security headers:

| Method & Route | Description | Key Guarantees |
|---|---|---|
| `GET /health` | Liveness probe & runtime telemetry | `200 OK` JSON + security headers |
| `GET /api/v1/speakers` | Acoustic catalog (`?category=` filter) | Driver specs, sensitivity `dB/W/m`, impedance, pricing |
| `POST /api/v1/acoustics/room-analyze` | 6-band Sabine/Eyring RT60, top 10 modes, $f_s$, Bolt score, Auto-EQ | Strict bounds validation (`400 ProblemDetails`) |
| `POST /api/v1/dsp/biquad-response` | Cascaded Audio EQ Cookbook magnitude (dB) & phase across 31 ISO 1/3-octave bands | Nyquist guard + Jury-stable normalized IIR coefficients |
| `POST /api/v1/builds/reserve` | Idempotent bespoke serialized build slot reservation (`Idempotency-Key` required) | Atomic race lock: `1× 201 Created` + `N-1× 409 Conflict` on final slot, `200 OK` safe replay on identical key+payload, `409 Conflict` on mutated payload |

### 3. Code-Split 3D PBR Studio, Spatial Audition Lab & Bespoke Commerce
- **Aggressive Lazy Code-Splitting**: `AetherStage3D` (`three`), `AcousticAnatomy`, `RoomAcousticsLab`, `SpatialAuditionLab`, `CollectionGallery`, and all modal/drawer overlays (`ProductQuickView`, `HardwareCompareDrawer`, `CartDrawer`, `CheckoutModal`) are lazy-loaded via `React.lazy` + `Suspense` and Vite `manualChunks`.
- **Security & UX Hygiene**: Strict Content-Security-Policy & `Referrer-Policy: strict-origin-when-cross-origin`, zero `dangerouslySetInnerHTML`/`innerHTML`/`eval`, crisp native pointer ergonomics (zero custom mouse cursors), zero UI emojis, full `EN / VI` localization, and Obsidian/Alabaster circular View-Transition themes.

---

## Verified 4-Gate Engineering Benchmarks

| Verification Gate | Command / Target | Verified Result |
|---|---|---|
| **Gate 1 — Frontend Unit Tests** | `npm test` (Vitest) | **85 / 85 passed** (`8` test suites, including `26` new deterministic room-physics & biquad DSP tests) |
| **Gate 2 — Production Bundle Split** | `npm run build` (`tsc -b && vite build`) | **0 errors** — Initial entry `index.js` dropped from `531.26 kB` -> **`59.09 kB` (`19.24 kB gzip`)** (`-88.9%`); lazy `three` chunk `479.54 kB` (`120.07 kB gzip`); lazy `RoomAcousticsLab` `26.35 kB` |
| **Gate 3 — `.NET 10` Backend Suite** | `dotnet test backend/Aether.sln` | **25 / 25 passed** (`0` warnings, `0` errors under `TreatWarningsAsErrors=true`), including **10-way concurrent build slot race test (`1× 201 Created`, `9× 409 Conflict`)** |
| **Gate 4 — Headless Playwright E2E** | `vite preview` @ `1440x900` & `390x844` | **`0` console errors · `0` page errors · `0` failed requests · `0px` horizontal overflow**; live Bare Concrete (`2.33s`) -> Auto-Optimize (`0.34s`), Cube Bolt Grade (`D`), Sync Auto-EQ, Theme Wipe & CSP verified |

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
│   │   ├── RoomAcousticsLab.tsx        # Lazy v4.0 Standing-Wave & Sabine/Eyring Optimizer
│   │   ├── AetherStage3D.tsx           # Lazy Three.js PBR 3D Hardware Monolith
│   │   ├── SpatialAuditionLab.tsx      # Lazy Web Audio DSP, HRTF Radar & THD Suite
│   │   └── ...                         # Configurator, Anatomy, Gallery & Lazy Drawers
│   ├── engines/
│   │   ├── roomAcousticsEngine.ts      # Helmholtz, Sabine/Eyring, Bolt & Audio EQ Cookbook
│   │   └── __tests__/                  # 85 deterministic Vitest unit tests
│   └── types/studio.ts                 # Lightweight shared 3D studio union types
├── backend/
│   ├── Aether.sln
│   ├── Directory.Build.props           # net10.0, Nullable=enable, TreatWarningsAsErrors=true
│   ├── Dockerfile                      # Multi-stage .NET 10 SDK -> non-root ASP.NET runtime
│   ├── src/Aether.Domain/              # Physics, Biquad DSP, Catalog & Idempotent Reservation
│   ├── src/Aether.Api/                 # Minimal API endpoints, validation & security headers
│   └── tests/Aether.Api.Tests/         # 25 xUnit + WebApplicationFactory<Program> tests
├── docs/
│   ├── openapi.yaml                    # OpenAPI 3.1.0 contract matching all live routes
│   ├── ADR-001-Sabine-Eyring-Room-Acoustics-And-Biquad-DSP.md
│   └── ADR-002-Idempotent-Bespoke-Build-Reservation.md
├── Dockerfile                          # Multi-stage Node 22 -> NGINX 1.27 Alpine
├── nginx.conf                          # Strict CSP, immutable assets & /api reverse proxy
└── docker-compose.yml                  # web + api + postgres:16-alpine + redis:7-alpine
```
