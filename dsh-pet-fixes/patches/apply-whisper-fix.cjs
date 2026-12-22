#!/usr/bin/env node
/*
 * Re-applies the publish-failure diagnostic when upstream changes its log.
 */
const { readFileSync, writeFileSync } = require("node:fs");
const { execFileSync } = require("node:child_process");

const target = process.argv[2];
if (!target) {
	console.error("Usage: node apply-whisper-fix.cjs <path/to/lib/index.js>");
	process.exit(1);
}

const T = "\t";
const EDITS = [
	{
		name: "surface publish failures",
		find: 'publishWhisper(petId).catch((e) => log.warn("[dsh-pet] 碎碎念异常：" + (e instanceof Error ? e.message : String(e))));',
		replace: 'publishWhisper(petId).catch((e) => log.warn("[dsh-pet] whisper publish failed pet=" + petId, e));',
	},
];

const count = (haystack, needle) => haystack.split(needle).length - 1;

let source;
try {
	source = readFileSync(target, "utf8");
} catch (e) {
	console.error(`cannot read ${target}: ${e.message}`);
	process.exit(1);
}

let patched = 0;
let warns = 0;
for (const edit of EDITS) {
	const hits = count(source, edit.find);
	if (hits === 1) {
		source = source.replace(edit.find, edit.replace);
		patched++;
		console.log(`ok      ${edit.name}`);
	} else if (count(source, edit.replace) === 1) {
		console.log(`already ${edit.name}`);
	} else if (hits > 1) {
		warns++;
		console.log(`WARN    ${edit.name}: anchor appears ${hits} times, ambiguous - patch by hand`);
	} else {
		warns++;
		console.log(`WARN    ${edit.name}: anchor not found - upstream wording changed, patch by hand`);
	}
}

if (patched > 0) {
	writeFileSync(target, source);
	console.log(`files rewritten: ${patched}`);
} else {
	console.log("files rewritten: 0");
}

try {
	execFileSync(process.execPath, ["--check", target], { stdio: "pipe" });
	console.log("node --check: clean");
} catch (e) {
	console.error("node --check FAILED:", String(e.stderr || e.message).trim());
	process.exit(1);
}

if (warns > 0) process.exit(2);
