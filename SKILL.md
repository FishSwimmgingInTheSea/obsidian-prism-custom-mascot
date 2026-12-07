---
name: obsidian-prism-custom-mascot
description: >-
  Create, extract, animate, add signature skill effects, hot-reload, or restore
  custom anime/pixel desktop pets (mascots) inside Google Antigravity's
  Obsidian Prism plugin. Use when the user asks to replace or customize a
  desktop pet character, generate reusable mascot image prompts, fix invisible
  mascots, add custom character skill animations (e.g. lightning, aura, flames),
  smooth out drag physics, enable autonomous patrolling, or roll back a custom
  pet to stock Obsidian Prism sprites.
---

# Obsidian Prism Custom Desktop Pet Workflow

Turn any character image (anime, pixel art, or OC) into a live animated desktop
pet above Google Antigravity's chat composer using Obsidian Prism's
`dual-mascot-rig.js`, complete with transparent cutout, 60fps collar-pivot
articulated drag physics, autonomous walking patrol, character skill effects,
and zero-restart hot reload.

## Key Paths

- **Plugin directory**: `~/.gemini/config/plugins/obsidian-prism/`
- **Plugin config**: `~/.gemini/config/plugins/obsidian-prism/config.json`
- **Target mascot rig**: `~/.gemini/config/plugins/obsidian-prism/dual-mascot-rig.js`
- **Clean backup**: `~/.gemini/config/plugins/obsidian-prism/dual-mascot-rig.js.bak`
- **Available slots**: `cat` (`k`, default target), `clawd` (`c`), `dragon` (`d`), `whale` (`w`)

---

## Step 0: Ensure Mascot Module Is Actually Enabled

Fresh installs of Obsidian Prism (`v1.0.9-beta.6+`) ship with
`features.mascot: false` and `hiddenDockTabs: "wallpaper,mascot,ai"`. Even if
the user selects a mascot preset in Settings, `shouldEnableMascot()` stays
`false` unless the module flag is enabled.

Check `~/.gemini/config/plugins/obsidian-prism/config.json` and ensure:
- `"features": { ..., "mascot": true }`
- `"hiddenDockTabs"` does **not** include `"mascot"`
- `"mascot"` is not `"off"` (e.g. `"r:k1"` for solo custom pet on `cat` slot, or `"quad-minis"` alongside stock pets)

---

## Step 1: Prepare or Request a Character Image

If the user has not generated a sprite yet or wants reusable prompts, provide
the 3:4 vertical portrait templates from
[prompt-templates.md](./references/prompt-templates.md):

- Prefer **3:4 vertical portrait** (not 1:1) so full-body characters stay sharp.
- Default background: flat uniform chroma-key green (`#00FF00`); switch to
  magenta (`#FF00FF`) if the character has green hair or green clothing.
- Full body from head to shoes must be completely inside frame with margins.

---

## Step 2: Extract Transparent Sprite & Visually Inspect

Run the zero-dependency Windows extractor [extract-sprite.ps1](./scripts/extract-sprite.ps1)
(uses built-in .NET `System.Drawing`, auto-strips corner AI watermarks via
largest-connected-component filtering, despills fringes, and generates both a
split dark/light preview and a 10×10 coordinate grid):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/extract-sprite.ps1 `
  -SrcPath "<uploaded_image>" `
  -OutPngPath "<scratch>/pet_sprite.png" `
  -PreviewPath "<scratch>/pet_preview.png" `
  -GridPath "<scratch>/pet_grid.png" `
  -Mode green `
  -TargetHeight 192
```

- Use `-Mode green` for `#00FF00`, `-Mode magenta` for `#FF00FF`, or
  `-Mode auto` for existing clean flat-color illustrations (e.g. light-blue bg).
- **Mandatory visual verification**: Read `<scratch>/pet_preview.png` with
  `read_file` to verify zero halo/fringe on both dark and light backgrounds.
- **Coordinate calibration (when adding eye/hand FX)**: Read
  `<scratch>/pet_grid.png` with `read_file` to read normalized `(u, v)` in
  `[0..1]` for:
  - Left/right eyes (`--eye-l u,v --eye-r u,v`)
  - Skill hand (`--hand u,v`)
  - Head/torso split (`--head-end`, default `0.42`) and legs split
    (`--legs-start`, default `0.76`)
  - Default sprite facing direction (`--faces left` or `--faces right`)

---

## Step 3: Build & Validate the Patched Mascot Rig

Run [patch-mascot.mjs](./scripts/patch-mascot.mjs) against a **clean** source
`dual-mascot-rig.js` (never double-patch an already patched file; pass
`dual-mascot-rig.js.bak` via `--src` when iterating):

```powershell
node scripts/patch-mascot.mjs `
  --src "C:\Users\<USER>\.gemini\config\plugins\obsidian-prism\dual-mascot-rig.js.bak" `
  --png "<scratch>/pet_sprite.png" `
  --out "<scratch>/dual-mascot-rig.custom.js" `
  --slot cat `
  --label "<CharacterName>" `
  --height 72 `
  --faces left `
  --fx lightning `
  --eye-l 0.285,0.320 `
  --eye-r 0.555,0.320 `
  --hand 0.82,0.72
```

Available `--fx` presets: `lightning` (Chidori/Sharingan/Susanoo/Amaterasu),
`flame`, `sakura`, `starlight`, `minimal`. For unique character skills, edit
the generated helper functions directly while keeping these hard-won rules:

### Critical Engineering Guardrails
1. **Never use `streamTier > 0` to detect AI working state**: `streamTier`
   defaults to `2` even when idle (it is a speed tier, not a boolean!). Always
   check `pose === 'write' || !!streaming` so working FX turn off cleanly when
   AI stops replying.
2. **Smooth drag requires collar-pivot + 60fps rAF**:
   - Switch `canvas.style.transformOrigin` to `'48px 24px'` (collar/neck) while
     `actor.dragging` is true, and restore feet origin on release.
   - Do **not** add an opposite canvas rotation during drag (it fights
     `applyActorTransform`'s `ent.rot = clamp(-vx * 0.7, -14, 14)`).
   - Decay `ent.vx` and `ent.rot` on a self-stopping 60fps `rAF` while dragging
     so pausing mid-air smoothly settles the pendulum while articulated legs
     keep kicking.
3. **Autonomous movement on `cat` / `whale` slots**: Stock Obsidian Prism
   forces `cat` and `whale` into `'loaf'` sleep every alternating 9 seconds.
   `patch-mascot.mjs` removes that trap for the customized slot and injects a
   roaming patrol loop + alternating leg stride animation.
4. **Keep PNG compact**: Target ~192px height (~25–45 KB PNG) so the inline
   data URI loads instantly with zero CSP or network issues.

---

## Step 4: Backup, Deploy & Compiler-Verify

1. Preserve the original file once (never overwrite an existing `.bak`):
   ```powershell
   $dst = "$env:USERPROFILE\.gemini\config\plugins\obsidian-prism\dual-mascot-rig.js"
   if (-not (Test-Path "$dst.bak")) { Copy-Item $dst "$dst.bak" }
   Copy-Item "<scratch>/dual-mascot-rig.custom.js" $dst -Force
   ```
2. Verify through Obsidian Prism's own LZSS minifier + `vm.Script` compiler:
   ```powershell
   node -e "const cdp=require(process.env.USERPROFILE+'/.gemini/config/plugins/obsidian-prism/cdp.js');const expr=cdp.buildMascotChannelExpression({mascot:'quad-minis',features:{mascot:true}});new (require('node:vm')).Script(expr);console.log('BUNDLE_OK bytes='+Buffer.byteLength(expr,'utf8'));"
   ```

---

## Step 5: Live Hot-Reload (No Antigravity Restart Needed)

Simply overwriting `dual-mascot-rig.js` does **not** dispose an already-mounted
DOM mascot stage in the live window. Force a clean live remount via
`config.json`:

1. Set `"mascot": "off"` in `~/.gemini/config/plugins/obsidian-prism/config.json`.
2. Wait ~5–8 seconds (one daemon poll cycle at `pollIntervalMs: 2500`) so the
   running daemon tears down `.ag-cs-crab` and deletes `window.__agDualMascotRig`.
3. Restore `"mascot"` to the user's desired roster (e.g. `"quad-minis"` or
   `"r:k1"`).
4. If the window still shows a cached instance, instruct the user to run
   `Ctrl+Shift+P` → **Reload Window**.

---

## Rollback / Uninstall Custom Pet

Run [restore-mascot.mjs](./scripts/restore-mascot.mjs) to restore
`dual-mascot-rig.js` from `.bak`, then perform Step 5 (`"mascot": "off"` →
wait ~5s → restore preset) to clear the custom sprite from the live window.
