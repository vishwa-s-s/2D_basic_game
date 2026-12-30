# TIRO MART – Advanced First-Person 3D Supermarket Simulator (v2.0)

An expandable **first-person 3D supermarket management game** built with **Three.js**, **Vite**, **Node.js**, and a lean offline **Android SDK WebView** wrapper (`com.tiromart.game`, Android `7.0+` / API 24–35).

## Quick Start

```bash
bun install        # or npm install
bun run verify     # runs 30-level, catalog, doorway, pathfinding, economy & save recovery tests
bun run build      # outputs production bundle to dist/
npm start          # serves dist/ on http://localhost:8080
bun run build:apk  # outputs signed release/TIRO-MART-3D-v2.0.0.apk
```

## Key Features (v2.0 Upgrade)

- **Atomic Permanent Save & Resume**: Dual-backed persistence via Android's native `SaveBridge` (`getFilesDir()` with `fsync` + atomic move + `.bak` backup) and checksummed `localStorage`. Flushes automatically on purchases, orders, level-ups, pause/stop/background events, and every 8 seconds. Includes **Continue Game** and confirmed **New Game** options.
- **Realistic 3D Humans & Staff**: 12+ diverse personas with detailed canvas-painted facial features (eyes, iris, eyebrows, nose, lips, glasses, beards, age lines), sculpted 3D noses/ears, 7 hairstyles, varied clothing/body proportions, and walking, picking, cart-pushing, carrying-bag, waving, and cashier-scanning animations.
- **30-Level Progressive Expansion**: Level 1 starts with **6 staple products** (`Rice`, `Wheat flour`, `Sugar`, `Salt`, `Biscuits`, `Mineral water`) across starter bays (`K1`, `S1`, `D1`) and gradually unlocks all **12 double-sided racks**, **96 shelf rows**, **80 unique products**, **Floor 1 + Stairs** (Lv 10), and **Floor 2 + Glass Elevator** (Lv 20).
- **Wholesale Supplier & Physical Deliveries**: Order unlocked products with real wholesale costs, storage capacity checks, live order statuses (`ORDERED → IN TRANSIT → DELIVERED → RECEIVED`), animated 3D **Delivery Truck**, physical cardboard boxes at the outdoor **Receiving Bay**, and real **Storage Room** stocking.
- **Walkable Outdoor World & Store Management**: Roam outside onto the sidewalk and street with neighboring illuminated buildings, pedestrians, streetlamps, and an interactive physical **OPEN / CLOSED** board. Customize **Store Name** (Lv 2+) and **Operating Hours** (Lv 4+) with manual open/close override.
- **Dynamic Time, Weather & Seasons**: Day/night cycle with sunrise/sunset, 4 seasons, 4 weather modes (`Sunny`, `Cloudy`, `Rain`, `Fog`), wet reflective street surfaces, night streetlamps/windows, and lightweight 3D rain particles.
- **11 Hireable Staff & Specialized Robots**: Human Biller (L3), Cleaning Robot (L5), Restocking Robot (L8), Stock Scanner Robot (L11), Cargo Robot (L14), Smart Cashier Robot (L17), Customer Assistant Robot (L20), Inventory Sorting Robot (L23), Multi-Floor Transport Robot (L26), Advanced Service Robot (L29), and Supervisor Robot (L30).
- **Android Mobile UX & Performance**: Touch virtual joystick, camera **Zoom** button / pinch-to-zoom / `Z`, **Close-Up Rack View** (both Side A & B with 1-tap Refill), `Low/Medium/High` graphics quality, shadow & weather toggles, and touch sensitivity slider.

## Installing the Android APK
1. Copy or download `release/TIRO-MART-3D-v2.0.0.apk` to your Android phone.
2. Tap it in your **Files** app (if prompted, allow **Install unknown apps**).
3. Tap **Install** and launch **TIRO MART** (runs fully offline in landscape fullscreen; preserves existing save data across app updates).