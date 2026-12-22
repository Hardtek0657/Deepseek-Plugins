#!/usr/bin/env node
/**
 * dsh-pet UI localization: replaces the plugin's hardcoded Chinese UI strings
 * (bubbles, chat dialog, score popup, notifications, balance readout, desktop
 * error banners) with English equivalents inside the SHIPPED bundles.
 *
 * The plugin ships prebuilt bundles (lib/client.js, runtime/electron-helper/*),
 * so editing src/*.ts alone changes nothing at runtime. This script rewrites the
 * bundles in place and is safe to re-run after a plugin update.
 *
 * Usage:  node apply-english.js
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Target resolution: explicit argument, then DSH_PET_DIR, then the default
// desktop profile — so the same script works on any machine.
const PKG = process.argv[2] || process.env.DSH_PET_DIR;
if (!PKG) {
  console.error('Usage: node apply-english.cjs <dsh-pet dir>');
  process.exit(1);
}

const TARGETS = [
  path.join(PKG, 'lib/client.js'),
  path.join(PKG, 'lib/index.js'),
  path.join(PKG, 'runtime/electron-helper/shared-core.js'),
  path.join(PKG, 'runtime/electron-helper/sprite/menu.js'),
  path.join(PKG, 'runtime/electron-helper/sprite.js'),
  path.join(PKG, 'runtime/electron-helper/renderer.js'),
];

// Settings pickers are interactive controls; this static localizer must never
// rewrite the settings bundle where a broken anchor can damage their handlers.
const UI_TARGETS = TARGETS.filter((target) => !target.endsWith(path.join('lib', 'client.js')) && !target.endsWith(path.join('runtime', 'electron-helper', 'shared-core.js')));

/** [find, replace, expectedTotalAcrossTargets] */
const REPLACEMENTS = [
  // ---------- balance bubble (src/shared/balance.ts) ----------
  ['weekly: "周"', 'weekly: "wk"', 2],
  ['monthly: "月"', 'monthly: "mo"', 2],
  ['return "已重置";', 'return "Reset";', 2],
  ['+ " 天";', '+ "d";', 2],
  ['+ " 小时";', '+ "h";', 2],
  [
    'text: "当前服务商暂不支持余额查询"',
    'text: "Balance query is not supported for this provider"',
    2,
  ],
  ['text: "当前服务商：" + state.provider', 'text: "Provider: " + state.provider', 2],
  ['text: "缺少余额查询凭证"', 'text: "Missing balance query credentials"', 2],
  ['text: "余额查询失败"', 'text: "Balance query failed"', 2],
  [
    'text: w.label + "额度已用 " + Math.round(w.percent) + "%"',
    'text: w.label + " quota used " + Math.round(w.percent) + "%"',
    2,
  ],
  ['text: "额度数据不可用"', 'text: "Quota data unavailable"', 2],
  ['text: "余额 " + amount', 'text: "Balance " + amount', 2],
  ['text: "余额（"', 'text: "Balance ("', 2],
  [
    'text: v.tier === "peak" ? "峰" : "谷"',
    'text: v.tier === "peak" ? "peak" : "off-peak"',
    2,
  ],
  ['text: "）" + amount', 'text: ") " + amount', 2],

  // ---------- whisper bubble (src/shared/whisper.ts) ----------
  [
    '"当前对话未配置模型，碎碎念不可用"',
    '"No model configured for this conversation; whisper unavailable"',
    2,
  ],
  [
    '"碎碎念生成失败" + (state.message ? "：" + state.message : "")',
    '"Whisper generation failed" + (state.message ? ": " + state.message : "")',
    2,
  ],

  // ---------- click score popup (src/shared/score-popup.ts) ----------
  [
    '"速度 " + Math.round(opts.speed) + " · 大小 " + Math.round(opts.size)',
    '"Speed " + Math.round(opts.speed) + " · Size " + Math.round(opts.size)',
    2,
  ],

  // ---------- chat dialog (src/shared/chat.ts) ----------
  ['input.placeholder = "说点什么…";', 'input.placeholder = "Say something…";', 2],
  [
    'err.textContent = "对话失败：" + (state.message ?? state.reason);',
    'err.textContent = "Chat failed: " + (state.message ?? state.reason);',
    2,
  ],

  // ---------- OS notifications (src/shared/notify.ts; browser bundle only) ----------

  // ---------- chat dialog error path + test notification ----------
  [
    'err.textContent = "对话异常：" + String(e && e.message ? e.message : e);',
    'err.textContent = "Chat error: " + String(e && e.message ? e.message : e);',
    2,
  ],
  ['new Notification("测试通知", {', 'new Notification("Test notification", {', 1],
  [
    'body: "【dsh-pet】系统通知已就绪。",',
    'body: "dsh-pet system notifications are ready.",',
    1,
  ],
  [
    'throw new Error("dsh-pet: 对话响应非法")',
    'throw new Error("dsh-pet: invalid chat response")',
    2,
  ],
  [
    't("notifyDenyError") + (r.message ? "：" + r.message : "")',
    't("notifyDenyError") + (r.message ? ": " + r.message : "")',
    1,
  ],

  // ---------- host LLM prompts (lib/index.js): the user-side instruction was
  // Chinese, so models answered in Chinese no matter how English the persona was.
  [
    'const USER_TEXT = "随便说一句日常碎碎念，一句就好，20 字以内。";',
    'const USER_TEXT = "Say one short, casual line of idle chatter — one sentence, under 20 words.";',
    1,
  ],
  [
    'return "随便说一句日常碎碎念，一句就好，20 字以内。\\n这次会配一张表情包一起显示，图的内容是：" + meme.name + "（" + meme.desc + "）。\\n请让这句话和这张图的情绪/场景自然契合，像是配合画面说出来的；不要描述画面本身。";',
    'return "Say one short, casual line of idle chatter — one sentence, under 20 words.\\nA reaction image will be shown with it. The image is: " + meme.name + " (" + meme.desc + ").\\nMake the line fit that image\'s mood and scene naturally, as if said while it is on screen; do not describe the image itself.";',
    1,
  ],
  [
    'return "\\n\\n[配图] 回复结尾可选附一张表情包给用户看，从下列清单里挑最贴合当前语境的：\\n" + memeCatalog(pool) + "\\n挑中就在回复最后另起一行写 [图:名称]（名称原样照抄）；没有合适的就完全不要写这个标记。";',
    'return "\\n\\n[image] You may attach one reaction image at the end of your reply. Pick the one that best fits the current context from this list:\\n" + memeCatalog(pool) + "\\nIf you pick one, write [图:名称] on its own line at the very end of the reply (copy the name exactly); if none fits, do not write the tag at all.";',
    1,
  ],
  [
    'const nameLine = name$1 ? "你的名字是“" + name$1 + "”。" : "";',
    'const nameLine = name$1 ? "Your name is “" + name$1 + "”." : "";',
    1,
  ],

  // ---------- time-context prompt (also appended on every generation) ----------
  ['[23, "深夜"]', '[23, "late night"]', 1],
  ['[19, "晚上"]', '[19, "evening"]', 1],
  ['[17, "傍晚"]', '[17, "dusk"]', 1],
  ['[13, "下午"]', '[13, "afternoon"]', 1],
  ['[11, "中午"]', '[11, "noon"]', 1],
  ['[9, "上午"]', '[9, "late morning"]', 1],
  ['[7, "早上"]', '[7, "morning"]', 1],
  ['[5, "清晨"]', '[5, "early morning"]', 1],
  ['[0, "凌晨"]', '[0, "small hours"]', 1],
  ['"星期日",', '"Sunday",', 1],
  ['"星期一",', '"Monday",', 1],
  ['"星期二",', '"Tuesday",', 1],
  ['"星期三",', '"Wednesday",', 1],
  ['"星期四",', '"Thursday",', 1],
  ['"星期五",', '"Friday",', 1],
  ['"星期六"', '"Saturday"', 1],
  ['return "凌晨";', 'return "small hours";', 1],
  ['return day === 0 || day === 6 ? "周末" : "工作日";', 'return day === 0 || day === 6 ? "weekend" : "weekday";', 1],
  [
    'return delta === 1 ? "明天就是" + entry.name : "快要过" + entry.name + "了";',
    'return delta === 1 ? "tomorrow is " + entry.name : entry.name + " is coming up";',
    1,
  ],
  [
    'if (delta === 0) return "今天是" + (entry.spoken ?? entry.name);',
    'if (delta === 0) return "today is " + (entry.spoken ?? entry.name);',
    1,
  ],
  [
    'return span - daysIn === 1 ? entry.name + "假期最后一天了" : "还在" + entry.name + "假期里";',
    'return span - daysIn === 1 ? entry.name + " is on its last day" : "still in " + entry.name;',
    1,
  ],
  [
    'return rest <= 1 ? entry.name + "刚过完" : entry.name + "这么快就过完了";',
    'return rest <= 1 ? entry.name + " just ended" : entry.name + " went by so fast";',
    1,
  ],
  [
    'clause: ahead === 1 ? "明天就放" + name$1 + "了" : "快要放" + name$1 + "了",',
    'clause: ahead === 1 ? name$1 + " starts tomorrow" : name$1 + " is coming up",',
    1,
  ],
  ['clause: name$1 + "开始了",', 'clause: name$1 + " has started",', 1],
  ['clause: name$1 + "快结束了",', 'clause: name$1 + " is almost over",', 1],
  ['clause: "正在放" + name$1,', 'clause: "currently on " + name$1,', 1],
  [
    'clause: rest <= 1 ? name$1 + "刚结束" : name$1 + "这么快就过完了",',
    'clause: rest <= 1 ? name$1 + " just ended" : name$1 + " went by so fast",',
    1,
  ],

  // holiday names (only surface inside the time-context sentence)
  ['name: "元旦"', 'name: "New Year\'s Day"', 1],
  ['name: "跨年夜"', 'name: "New Year\'s Eve"', 1],
  ['name: "情人节"', 'name: "Valentine\'s Day"', 1],
  ['name: "愚人节"', 'name: "April Fools\' Day"', 1],
  ['name: "妇女节"', 'name: "Women\'s Day"', 1],
  ['name: "青年节"', 'name: "Youth Day"', 1],
  ['name: "劳动节"', 'name: "Labour Day"', 1],
  ['name: "儿童节"', 'name: "Children\'s Day"', 1],
  ['name: "建党节"', 'name: "Party Founding Day"', 1],
  ['name: "建军节"', 'name: "Army Day"', 1],
  ['name: "教师节"', 'name: "Teachers\' Day"', 1],
  ['name: "国庆节"', 'name: "National Day"', 1],
  ['name: "万圣夜"', 'name: "Halloween"', 1],
  ['name: "平安夜"', 'name: "Christmas Eve"', 1],
  ['name: "圣诞节"', 'name: "Christmas"', 1],
  ['name: "春节"', 'name: "Spring Festival"', 1],
  ['name: "除夕"', 'name: "Lunar New Year\'s Eve"', 1],
  ['name: "元宵节"', 'name: "Lantern Festival"', 1],
  ['name: "清明节"', 'name: "Qingming Festival"', 1],
  ['name: "端午节"', 'name: "Dragon Boat Festival"', 1],
  ['name: "中秋节"', 'name: "Mid-Autumn Festival"', 1],
  ['name: "七夕"', 'name: "Qixi Festival"', 1],
  ['name: "中元节"', 'name: "Ghost Festival"', 1],
  ['name: "重阳节"', 'name: "Double Ninth Festival"', 1],
  ['name: "腊八节"', 'name: "Laba Festival"', 1],
  ['name: "小年"', 'name: "Little New Year"', 1],
  ['name: "龙抬头"', 'name: "Longtaitou"', 1],
  ['name: "寒假"', 'name: "winter break"', 1],
  ['name: "暑假"', 'name: "summer break"', 1],
  ['spoken: "大年初一"', 'spoken: "Lunar New Year\'s Day"', 1],
  ['spoken: "新年第一天"', 'spoken: "first day of the new year"', 1],

  // ---------- generation-failure reasons (rendered inside the pet bubble) ----------
  ['return "生成已取消";', 'return "generation was cancelled";', 1],
  ['return "输出达到上限，未产出正文";', 'return "hit the output limit before any text was produced";', 1],
  ['return "模型未返回文本";', 'return "the model returned no text";', 1],
  ['return "未提供失败原因";', 'return "no failure reason was reported";', 1],

  // ---------- slash-command replies shown in the conversation ----------
  ['text: "已触发桌宠余额显示"', 'text: "Triggered the pet balance display"', 1],
  ['text: "当前桌宠：" + (found ? petDisplayName(found) : cur || "（无可交互桌宠）")', 'text: "Current pet: " + (found ? petDisplayName(found) : cur || "(no interactive pet)")', 1],
  ['text: "已选择桌宠：" + petDisplayName(byId)', 'text: "Selected pet: " + petDisplayName(byId)', 1],
  ['text: "已选择桌宠：" + petDisplayName(byName[0])', 'text: "Selected pet: " + petDisplayName(byName[0])', 1],
  ['text: "「" + arg + "」有 " + byName.length + " 只桌宠（id：" + byName.map((p) => String(p.id)).join("、") + "），请用 id 指定"', 'text: "\\"" + arg + "\\" matches " + byName.length + " pets (ids: " + byName.map((p) => String(p.id)).join(", ") + "); please specify by id"', 1],
  ['text: "找不到桌宠「" + arg + "」（id 或名字都行；/pet 回车可打开选择框）"', 'text: "No pet named \\"" + arg + "\\" (id or name both work; press Enter on /pet to open the picker)"', 1],
  ['text: "没有可交互的桌宠"', 'text: "There is no interactive pet"', 1],
  ['text: "已让桌宠碎碎念一句"', 'text: "Made the pet whisper a line"', 1],
  ['text: "已发送，桌宠马上回应"', 'text: "Sent; the pet will answer shortly"', 1],
  [
    'fail("unknown-pet", "没有这只桌宠：" + petId)',
    'fail("unknown-pet", "No such pet: " + petId)',
    1,
  ],
  ['message: "没有这个动画：" + name$1', 'message: "No such animation: " + name$1', 1],
  ['message: "配图不在表情包池内：" + rawImage', 'message: "Image is not in the reaction pool: " + rawImage', 1],

  // ---------- desktop helper error banner (runtime/electron-helper/renderer.js) ----------
  [
    "errorEl.textContent = 'dsh-pet 配置错误：' + message;",
    "errorEl.textContent = 'dsh-pet config error: ' + message;",
    1,
  ],
  [
    "showError('petIndex=' + CONFIG.petIndex + ' 超出桌面宠物列表（共 ' + pets.length + ' 只），本窗口不创建宠物');",
    "showError('petIndex=' + CONFIG.petIndex + ' is outside the desktop pet list (' + pets.length + ' total); no pet is created for this window');",
    1,
  ],
  [
    "const msg = '配置加载失败：' + (e && e.message ? String(e.message) : String(e));",
    "const msg = 'Failed to load config: ' + (e && e.message ? String(e.message) : String(e));",
    1,
  ],

  // ---------- right-click menu tree (src/shared/menu.ts, shipped twice: ----------
  // ---------- lib/client.js + runtime/electron-helper/shared-core.js)  ----------
  // Wording follows the settings dictionary above so both surfaces agree.
  // In v0.4.14 these menu labels are patched by apply-menu-english.cjs.

  // ---------- desktop helper hints (runtime/electron-helper/sprite.js) ----------
  //

  // ---------- balance / credits readout rows (points + quota) ----------
  ['text: "积分数据不可用"', 'text: "Credits data unavailable"', 2],
  ['text: "余额 " + p.total + " " + p.unit', 'text: "Balance " + p.total + " " + p.unit', 2],
  // resetInText already returns English ("2.5h" / "Reset"); only the suffix is Chinese.
  [
    'const resetText = reset === "" ? "已重置" : reset + "重置";',
    'const resetText = reset === "" ? "Reset" : reset + " to reset";',
    2,
  ],
];

const counts = new Map(REPLACEMENTS.map((r) => [r[0], 0]));
const invalidFiles = new Set();
const perFile = [];
let changedFiles = 0;

for (const target of UI_TARGETS) {
  if (!fs.existsSync(target)) {
    perFile.push({ file: target, state: 'missing' });
    continue;
  }
  const original = fs.readFileSync(target, 'utf8');
  let text = original;
  let fileHits = 0;
  let fileBad = false;

  for (const [find, replace] of REPLACEMENTS) {
    const hits = original.split(find).length - 1;
    const done = original.split(replace).length - 1;
    if (hits === 1 && done === 0) {
      text = text.replace(find, replace);
      fileHits += hits;
      counts.set(find, counts.get(find) + 1);
    } else if (hits === 0 && done === 1) counts.set(find, counts.get(find) + 1);
    else fileBad = true;
  }

  if (text !== original) {
    const backup = target + '.en-backup';
    if (!fs.existsSync(backup)) fs.writeFileSync(backup, original, 'utf8');
    fs.writeFileSync(target, text, 'utf8');
    changedFiles++;
  }
  if (fileBad) invalidFiles.add(path.basename(target));
  perFile.push({ file: path.basename(target), state: fileHits > 0 ? `rewrote (${fileHits})` : 'unchanged' });
}

console.log('--- files ---');
for (const f of perFile) console.log(`  ${f.file}: ${f.state}`);

console.log('\n--- replacements ---');
let bad = 0;
for (const [find, , expected] of REPLACEMENTS) {
  const got = counts.get(find);
  const flag = got === expected ? 'ok  ' : 'WARN';
  if (got !== expected) bad++;
  console.log(`  ${flag} ${got}/${expected}  ${find.slice(0, 58)}`);
}

if (invalidFiles.size > 0) {
  bad++;
  console.log(`  WARN file-local anchor mismatch: ${[...invalidFiles].join(', ')}`);
}

console.log(`\nfiles rewritten: ${changedFiles}`);
if (bad > 0) {
  console.log(`${bad} replacement(s) did not match the expected count — inspect the WARN lines above.`);
  process.exitCode = 1;
} else {
  console.log('All replacements matched their expected counts.');
}
