# TIRO MART – First-Person 3D Supermarket Simulator

A **true first-person 3D supermarket browser game** built with **Three.js**, **Vite**, and **Node.js**. **You ARE the Service Robot** at `1.4 m` eye height walking the wide aisles of **TIRO MART**, refilling real 3D shelves across all 12 double-sided racks (`96` shelf rows, `80` exact products), guiding expressive shoppers, managing your cargo supply chain, and scanning orders on the animated **Billing / Checkout** conveyor belt.

## Quick Start

```bash
bun install      # or npm install
bun run build    # outputs production bundle to dist/
npm start        # serves dist/ on http://localhost:8080
bun run verify   # runs data, geometry, collision, supply & pathfinding checks
```

## Connected Systems & Character Behaviour

- **First-Person Service Robot (`1.4 m` eye height)**: Starts beside the front-left **Billing Counter**, **Quick Supply Pad**, and **Entrance**. Smooth collision sliding ensures nobody walks through shelves, counter, or walls.
- **Physical Cargo Supply Chain (`8/8`)**: Each manual shelf refill consumes `1` supply charge (shown live on the HUD and on the robot's forearm cube). Step onto the glowing cyan **Quick Supply Pad** (front-left) or **Supply Dock** (back-left) — or press **`E`** facing it — to reload to `8/8`.
- **4 Customer Archetypes (`10s` arrival interval)**:
  - **Express**, **Family** (rolling cart), **Browser** (may ask `🔍 Find <Product>?` in aisle — guide them for **`+₹15` tip**!), and **VIP** (golden crown, `1.5×` tips).
  - Articulated heads glance toward shelves or turn toward you when asking for help; shoppers use smooth corner steering, personal-space separation, visible **Patience Bars**, and physically remove products from shelves into their baskets/carts!
- **Billing Counter & Conveyor Belt**: Front shopper's items appear visibly lined up on the black conveyor belt and sweep past the red laser scanner when billed!
- **Store Star Rating (`4.5★`) & Happy Streak (`×2` / `×3`)**: Fast billing, guiding shoppers, saving empty-shelf waits, and keeping aisles `100%` clean boost tips and slow patience decay by `20%`.
- **Coordinated Robot Team**:
  - **Cleaning Robot (Level 1+)**: Patrols wide aisles, politely slows near people (`"Excuse me!"`), and scrubs floor spills with a foaming sparkle ring (`+₹5`).
  - **Stocker Robot (Level 2 Unlock)**: Physically fetches category-colored crates from the **Supply Dock**, carries them down aisles, and refills depleted shelves!
  - **Auto-Biller Robot (Level 3 Unlock)**: Watches items on the conveyor belt and automatically scans/bills queued shoppers.
- **Directional Compass Objective Pill**: Points toward the highest-priority store action (`↑ ↗ → ↘ ↓ ↙ ← ↖`) — click it to turn smoothly toward that task.

## Controls

| Input | Action |
|---|---|
| `WASD` / Arrow Keys or **Mobile Virtual Joystick** | Walk around the store (`Shift` sprints on desktop) |
| Mouse Drag / Touch Swipe / `Q` / Mobile `◀ ▶` | Look around 360° |
| `E` / `Space` / Tap **Action Button** | Refill shelf / Guide shopper / Bill order / Reload supply / Clean spill |
| `80 ITEMS` Button | Search all 80 products with live stock & shine a guide beacon on its rack |
| `M` / `Peek` | Optional quick overhead navigation peek |
| `L` | Toggle desktop Mouse Pointer Lock |

## Android APK Build & Install

This project includes a lean, offline native Android wrapper under `android/` (`com.tiromart.game`, Android `7.0+` / API 24–35, `sensorLandscape`, zero permissions) that bundles the built web game inside `assets/www/` and serves it locally via a virtual HTTPS origin.

```bash
bun run build:apk   # outputs signed release/TIRO-MART-3D-v1.0.0.apk
```

### Installing on an Android Phone
1. Download or copy `release/TIRO-MART-3D-v1.0.0.apk` to your Android phone.
2. Tap the `.apk` file in your **Files** app.
3. If prompted, allow **Install unknown apps** for your file manager or browser, then tap **Install**.
4. Open **TIRO MART** (runs fully offline in landscape fullscreen with hardware-accelerated WebGL and touch controls).