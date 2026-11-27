# ADR-001: Sabine/Eyring Room Acoustics Physics & Audio EQ Cookbook Biquad DSP

- **Status**: Accepted
- **Date**: 2026-11-28
- **Decision Makers**: Aether Acoustics Architecture Team
- **Scope**: `src/engines/roomAcousticsEngine.ts`, `backend/src/Aether.Domain/Services/RoomAcousticsService.cs`, `backend/src/Aether.Domain/Services/BiquadDspService.cs`

---

## 1. Context

Reference audiophile monitors such as **AETHER ONE** achieve $\pm 1.5\text{ dB}$ anechoic linearity, yet real listening rooms routinely impose $+10\text{ dB}$ to $+14\text{ dB}$ standing-wave pressure peaks below $250\text{ Hz}$ and reverberation tails exceeding $1.5\text{ s}$ in reflective rooms.

Aether Acoustics v4.0 must provide an interactive, deterministic physics engine shared identically between the browser (zero-latency 60fps slider response) and the `.NET 10` backend (authoritative API computation, JSON hardware calibration export, and validation) without drifting numerically or violating physical conservation invariants.

---

## 2. Architectural Decisions

### 2.1 Helmholtz Standing-Wave Resonance Model
We model rectangular room modes via the exact closed-form Helmholtz wave equation in dry air ($c = 343.0\text{ m/s}$ at $20^\circ\text{C}$):

$$f_{n_x, n_y, n_z} = \frac{c}{2}\sqrt{\left(\frac{n_x}{L}\right)^2 + \left(\frac{n_y}{W}\right)^2 + \left(\frac{n_z}{H}\right)^2}$$

- We enumerate **Axial** ($1$ non-zero index — highest acoustic energy) and **Tangential** ($2$ non-zero indices — $-3\text{ dB}$ energy relative to axial) harmonics across $n_x, n_y, n_z \in \{0..4\}$ up to $300\text{ Hz}$.
- Coincident or near-degenerate modes within $\pm 4\%$ frequency spacing trigger a clustering reinforcement bonus, accurately flagging cubic/square rooms ($L \approx W \approx H$) as severe modal-stacking hazards.

### 2.2 Dual Sabine & Eyring 6-Octave RT60 with Surface-Replacement Monotonicity
Classic Sabine ($RT_{60} = \frac{0.161 V}{A}$) overestimates reverberation time in well-damped mastering studios ($\bar{\alpha} > 0.30$), whereas Norris-Eyring ($RT_{60} = \frac{0.161 V}{-S \ln(1 - \bar{\alpha})}$) remains accurate at high absorption but risks a mathematical singularity if naive linear addition pushes $\bar{\alpha} \ge 1.0$.

We resolve this cleanly using an exponential surface-replacement absorption law when acoustic panels ($A_{\text{panels}}$ metric Sabins) are added to baseline room walls ($\alpha_0$):

$$\bar{\alpha}_{\text{treated}}(f) = 1 - (1 - \alpha_0(f)) \cdot \exp\left(-\frac{A_{\text{panels}}(f)}{S}\right)$$

This yields:
$$-S \ln(1 - \bar{\alpha}_{\text{treated}}) = -S \ln(1 - \alpha_0) + A_{\text{panels}}$$

**Guaranteed Invariants**:
1. At $A_{\text{panels}} = 0$, the model reduces exactly to textbook Sabine and Eyring equations.
2. Since $-\ln(1 - \alpha_0) \ge \alpha_0$ for all $\alpha_0 \in (0, 1)$, **$RT_{60,\text{Eyring}} \le RT_{60,\text{Sabine}}$ holds universally** across all presets and panel counts.
3. Both Sabine and Eyring $RT_{60}$ decrease **strictly monotonically** with every added Bass Trap, Broadband Absorber, or QRD Diffuser without ever clamping or dividing by zero.

### 2.3 Schroeder Frequency & Bolt Area Ratio Grading
- **Schroeder Crossover Frequency**: $f_s = 2000\sqrt{RT_{60,\text{mid}} / V}$ delineates the modal regime ($f < f_s$) where surgical parametric EQ is effective from the diffuse statistical field ($f > f_s$).
- **Bolt Area Evaluation**: Evaluates normalized horizontal ratios $(r_1 = \min(L,W)/H,\; r_2 = \max(L,W)/H)$ against Richard H. Bolt's (1946) optimal room ratio polygon using exact ray-casting plus near-integer degeneracy penalties ($r_1 \approx 1$, $r_2 \approx r_1$, $r_2 \approx 2$).

### 2.4 Auto-Correction IIR Filters & Audio EQ Cookbook Biquad Cascade
- We synthesize **3–5 narrow-Q peaking cuts** (`gainDb` $\in [-9.5, -2.0]\text{ dB}$, $Q \in [4.0, 10.0]$) targeting spaced resonant modes below $f_s$ (minimum $14\%$ relative spacing to avoid comb-phase cancellation).
- Both TypeScript and `.NET 10` evaluate exact normalized **Robert Bristow-Johnson Audio EQ Cookbook** coefficients $(b_0, b_1, b_2, a_1, a_2)$ and compute complex cascade magnitude/phase across the **31 ISO 1/3-octave frequencies** (`20 Hz – 20 kHz`).
- All synthesized second-order sections satisfy Jury's discrete-time IIR stability constraints ($|a_2| < 1$ and $|a_1| < 1 + a_2$).

---

## 3. Consequences

- **Positive**: Identical deterministic results across frontend and backend (`85` Vitest + `25` xUnit assertions verify invariants), zero floating-point blowups, and direct JSON export of real hardware-loadable biquad coefficients.
- **Trade-off**: Assumes shoebox rectangular room geometry; non-rectangular splayed control rooms require finite-element BEM/FEM solvers outside real-time browser constraints.
