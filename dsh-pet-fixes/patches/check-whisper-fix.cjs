// Round-trip check for apply-whisper-fix.js:
// 1. reverse the three edits on a copy of the live bundle (synthetic "pristine")
// 2. run the re-applier against it
// 3. require byte-identical output to the live bundle
const fs = require("node:fs");
const os = require("node:os");
const { join } = require("node:path");
const { execFileSync } = require("node:child_process");

const live = "C:/Users/Administrator/.dsh/profiles/desktop/node_modules/dsh-pet/lib/index.js";
const tmp = join(os.tmpdir(), "dsh-pet-pristine-test.js");
const T = "\t";

let s = fs.readFileSync(live, "utf8");
const n = (h, x) => h.split(x).length - 1;

const patched1 = [
	"/* ponytail: Cordis 4 throws when reading a service the plugin never injected; the desktop host has no standaloneAi. */",
	"const schedule = automaticWhisperSchedule((() => {",
	"\ttry { return ctx.standaloneAi; } catch { return void 0; }",
	"})(), pet.whisperEnabled === true, whisperPeriodSec(found.conf));",
].join("\n" + T.repeat(5));
const pristine1 = "const schedule = automaticWhisperSchedule(ctx.standaloneAi, pet.whisperEnabled === true, whisperPeriodSec(found.conf));";

const patched2 = [
	T.repeat(3) + "} catch (e) {",
	T.repeat(4) + "/* ponytail: a bare `return` here killed the timer for good; one failed tick now costs one period. */",
	T.repeat(4) + 'console.warn("[dsh-pet] whisper poll failed; retrying next period", e);',
	T.repeat(3) + "}",
	T.repeat(3) + "arm(next);",
].join("\n");
const pristine2 = [
	T.repeat(3) + "} catch {",
	T.repeat(4) + "return;",
	T.repeat(3) + "}",
	T.repeat(3) + "arm(next);",
].join("\n");

const patched3 = 'publishWhisper(petId).catch((e) => console.warn("[dsh-pet] whisper publish failed pet=" + petId, e));';
const pristine3 = "publishWhisper(petId).catch(() => {});";

for (const [name, find, repl] of [
	["1", patched1, pristine1],
	["2", patched2, pristine2],
	["3", patched3, pristine3],
]) {
	if (n(s, find) !== 1) {
		console.error(`edit ${name}: expected 1 occurrence, found ${n(s, find)}`);
		process.exit(1);
	}
	s = s.replace(find, repl);
}
fs.writeFileSync(tmp, s, "utf8");
console.log(`synthetic pristine: ${Buffer.byteLength(s)} bytes -> ${tmp}`);

execFileSync(process.execPath, ["--check", tmp], { stdio: "inherit" });
const out = execFileSync(process.execPath, ["C:/Users/Administrator/.dsh/dsh-pet/apply-whisper-fix.js", tmp], { encoding: "utf8" });
process.stdout.write(out);

const a = fs.readFileSync(live);
const b = fs.readFileSync(tmp);
if (!a.equals(b)) {
	console.error(`DIFFERS: live ${a.length}B vs repatched ${b.length}B`);
	process.exit(1);
}
console.log(`round-trip OK: repatched output is byte-identical to the live bundle (${a.length} bytes)`);
