#!/usr/bin/env node
/**
 * Restore original Obsidian Prism `dual-mascot-rig.js` from `.bak` backup.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const pluginDir = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'obsidian-prism');
const rig = path.join(pluginDir, 'dual-mascot-rig.js');
const bak = `${rig}.bak`;

if (!fs.existsSync(bak)) {
  console.error(`[ERROR] Backup not found: ${bak}`);
  process.exit(1);
}
fs.copyFileSync(bak, rig);
fs.unlinkSync(bak);
console.log(`[OK] Restored ${rig} from backup and removed ${bak}`);
console.log('[NEXT] Toggle config.json "mascot" -> "off" (wait ~5s) -> restore preset to hot-reload live window.');
