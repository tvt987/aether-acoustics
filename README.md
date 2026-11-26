# AETHER ACOUSTICS

**Ultra-Luxury Spatial Audio & Industrial Hardware Flagship E-Commerce Store & Real-Time 3D Studio Configurator**

Crafted by **Truong Van Tinh (`tvt987`)** — inspired by the tactile precision of Bang & Olufsen, Teenage Engineering, Apple hardware product showcases, Rimowa, and Aesop.

---

## Core Engineering & Creative Pillars

### 1. Real-Time 3D PBR Product Stage (`Three.js` + `RoomEnvironment` IBL + `ACESFilmic`)
- **Procedural 3D Hardware Monolith (`AETHER ONE`)**: Milled chamfered aerospace outer housing (`LatheGeometry` + brushed metal procedural textures), concentric laser-perforated acoustic waveguide grille, knurled 48-flute rotary volume crown with glowing vermilion LED arc, pure beryllium tweeter dome, carbon fiber monocoque chamber, dual-opposed OFC copper voice coils, and switchable magnetic isolation pedestal.
- **Scroll-Driven 5-Layer Exploded Choreography**: Synchronized with **Lenis** smooth inertial scroll and **GSAP ScrollTrigger** inside the **Acoustic Engineering Anatomy** section, smoothly separating all 5 internal sub-assemblies along the vertical elevation axis.
- **Interactive Camera & CAD Controls**: Spring-damped drag-to-orbit, magnetic pointer micro-tilt, 4 animated camera presets (`Hero 3/4`, `Rotary Crown`, `Driver Core`, `Exploded CAD`), Exploded View toggle, and technical CAD Wireframe overlay.

### 2. Interactive Bespoke Studio Configurator
- **4 Luxury Finishes** with real-time PBR color/metalness/roughness/clearcoat interpolation:
  - `Obsidian Titanium` — `$2,490`
  - `Raw Brushed Aluminum` — `$2,490`
  - `Warm Champagne Brass` — `$2,790`
  - `Archival Ceramic` — `$2,690`
- **Acoustic Stand Edition**: Switch live between `Desktop Isolator (+$0)` and `Floating Magnetic Pedestal (+$320)`.
- **Live 16-Character Fiber-Laser Engraving**: Instant brushed-metal spec plate preview with deterministic SKU line signatures.

### 3. Live Spatial Sound Audition Lab (`Web Audio API` DSP + 60fps FFT Canvas)
- Synthesizes warm musical studio chords and crystalline harmonic plucks natively via the **Web Audio API** — zero external audio dependencies.
- Live switching across 3 real DSP chains (`BiquadFilterNode`, `WaveShaperNode`, procedural stereo impulse `ConvolverNode`, and `StereoPannerNode`):
  - `01. Flat Studio Reference`
  - `02. Warm Analog Tube`
  - `03. 360° Spatial Concert Hall`
- Real-time `AnalyserNode` driving a 60fps concentric golden/vermilion harmonic field & spectrum visualizer on `<canvas>`.

### 4. Permanent Collection (6 Curated Hardware SKUs)
- `AETHER ONE` (`$2,490`), `AETHER ARC` (`$1,290`), `AETHER DAC-01` (`$890`), `AETHER FIELD` (`$1,150`), `AETHER SUB-X` (`$1,850`), and `AETHER STAND` (`$320`).
- Zero fragile external image URLs: every SKU features a bespoke procedural industrial SVG studio render reacting instantaneously to finish swatches.
- Category filtering, price sorting, and a slide-over **Quick-View Drawer** displaying measured `20Hz - 20kHz` frequency response SVG plots and acoustic architecture specs.

### 5. Production Cart, Idempotent Voucher Engine & 3-Step Express Checkout
- `localStorage`-persisted Shopping Bag Drawer with insured air courier threshold progress (`$1,500`).
- **Idempotent Voucher Engine** (`src/engines/voucher.ts`):
  - `AETHER15` — 15% Atelier Privilege
  - `STUDIO2026` — `$250` Studio Credit
  - `VIP500` — `$500` Collector Grant (orders `>= $2,000`)
  - Guards idempotently against duplicate application, invalid codes, and dynamic subtotal drops.
- **3-Step Express Checkout**:
  1. Zod-validated Concierge Shipping with 1-click demo autofill.
  2. Live 3D tiltable & 180-degree flippable metallic titanium payment card (flips cleanly on CVV focus).
  3. **Official Digital Authenticity Certificate**: Deterministic serial (`AETH-2026-XXXX`), cryptographic 64-char receipt hash, procedural 21x21 SVG QR matrix, itemized ledger, and print layout.

### 6. Luxury Micro-Interactions & Bilingual Architecture
- **View Transitions API** circular wipe switching between **Atelier Obsidian** (Dark) and **Gallery Alabaster** (Ivory Light).
- Spring-damped desktop **Magnetic Cursor** (`DRAG 3D`, `EXPLORE`, `AUDITION`, `QUICK VIEW`, `ADD TO BAG`).
- Complete **English / Vietnamese (`EN / VI`)** localization and optional Web Audio mechanical aluminum detent clicks.

---

## Tech Stack
- **Frontend**: React 19, TypeScript 5.7, Vite 6, Tailwind CSS v4
- **3D & Motion**: Three.js (`RoomEnvironment`, `ACESFilmicToneMapping`), GSAP + ScrollTrigger, Lenis
- **Audio DSP**: Native Web Audio API (`BiquadFilterNode`, `ConvolverNode`, `WaveShaperNode`, `AnalyserNode`)
- **Validation & Testing**: Zod, Vitest, Playwright E2E Verification
- **Deployment**: GitHub Actions CI + GitHub Pages (`base: '/aether-acoustics/'`)

---

## Local Development & Verification

```bash
npm install
npm test          # Run Vitest domain test suite
npm run build     # Type-check (tsc -b) + production Vite bundle
npm run preview   # Serve production bundle locally
```
