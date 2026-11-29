#!/usr/bin/env node
// ocweb.mjs ACTION '{"json":"params"}': drive OpenChamber's browser from a shell.
//
// Subagents don't get the openchamber_web tool, but it is a thin POST to the
// desktop app's local bridge, whose URL and token OpenChamber writes to
// ~/.config/openchamber/runtime-bridge.json. This calls that bridge directly.
// It relies on an undocumented interface, so expect it to need updating.
//
//   SLIM=1  keep only ok, error, tabId, path, text and "ref tag label" lines
//   MAX=n   cap output at n characters (default 4000)
import fs from 'node:fs';
import os from 'node:os';

const bridge = JSON.parse(fs.readFileSync(`${os.homedir()}/.config/openchamber/runtime-bridge.json`, 'utf8'));
const [action, params = '{}'] = process.argv.slice(2);
const res = await fetch(bridge.url, {
  method: 'POST',
  headers: { authorization: `Bearer ${bridge.token}`, 'content-type': 'application/json' },
  body: JSON.stringify({
    input: { action, ...JSON.parse(params) },
    sessionID: process.env.OPENCODE_SESSION_ID, callID: `cli-${Date.now()}`, tool: 'openchamber_web',
  }),
});
let out = await res.text();
if (process.env.SLIM) {
  try {
    const j = JSON.parse(out), d = j.data || {};
    out = JSON.stringify({
      ok: j.ok, error: j.error, tabId: d.tabId, path: d.path, text: d.text,
      refs: d.elements?.map(e => `${e.ref} ${e.tag} ${e.label ?? ''}`.trim()),
    });
  } catch {}
}
const max = +(process.env.MAX || 4000);
console.log(out.length > max ? `${out.slice(0, max)}\n…[${out.length} chars, MAX=${max}]` : out);
