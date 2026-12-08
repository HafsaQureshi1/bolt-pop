# Bolt Pop

A 3D screw puzzle. Turn the shape, take the screws out, sort them by colour and drop every part.

<p align="center">
  <img src="screenshots/menu.jpg" width="220" alt="Menu">
  <img src="screenshots/play.jpg" width="220" alt="Level 4, a mushroom">
  <img src="screenshots/levels.jpg" width="220" alt="Level map">
</p>

## Features

- **60 levels from 30 shapes** in real 3D. Every level has another shape; one comes back only after 30 levels, mirrored, in new colours and with more screws.
- **Screws on every side**, some hidden under other parts.
- **Parts** swing on their last screw and fall when it is out. Nothing falls from under a part that still rests on it.
- **Two boxes** on show and a **tray with five places**. One extra place per level costs a star.
- **Always solvable**: every level is dealt along a real unscrewing order and checked by a separate solver.
- **Stars and best score** per level, and the level reopens where it was left.

## Run

No install needed: any static server works. From the folder above:

```bash
node games-serve.js bolt-pop-3d 8986
```

## Levels and tests

```bash
node tool/levels.mjs   # rebuild src/levels.json
node --test            # check the levels and the rules
```

## Android

Needs Node 20+, JDK 21 (Android Studio's own one is fine) and the Android SDK. In PowerShell:

```powershell
npm install
node tool/www.mjs
npx cap add android        # first time only
node tool/www.mjs
npx cap sync android
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
cd android
.\gradlew assembleRelease
```

The file is `android/app/build/outputs/apk/release/app-release.apk`.

## Code

| File | What it is |
| --- | --- |
| `src/models.js` | the shapes |
| `src/rules.js` | rules, colour dealing, solver |
| `src/app.js` | screens, 3D scene, saving |
| `tool/levels.mjs` | level generator |

Three.js (MIT licence, `vendor/LICENSE`). Plus Jakarta Sans font (SIL Open Font License 1.1).
