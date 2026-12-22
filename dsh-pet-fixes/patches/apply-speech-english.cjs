#!/usr/bin/env node
/**
 * dsh-pet speech: makes the pet speak and write in English.
 *
 * Three things decide the language of a whisper or chat reply: the persona
 * (system prompt, user config), the user-role instruction, and the `[Now]`
 * background line appended to every system prompt. The first lives in the
 * user config; the last two are hardcoded Chinese in the host bundle, and the
 * LLM mirrors instruction language, so they are rewritten here.
 *
 * The TTS voice whitelist is also hardcoded (four Chinese voices) and the
 * config validator rejects anything outside it, so English voices are added
 * before the config can name one.
 *
 * Wording is English; nothing here changes behaviour beyond language. The
 * `[图:名称]` / `[动作:名称]` markers stay literal — they are protocol tokens
 * parsed by the host, not prose.
 *
 * Usage:  node apply-speech-english.cjs [dsh-pet dir]
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PKG = process.argv[2] || process.env.DSH_PET_DIR;
if (!PKG) {
  console.error('Usage: node apply-speech-english.cjs <dsh-pet dir>');
  process.exit(1);
}

/** English voices added ahead of the four Chinese ones; the config names one of these. */
const ENGLISH_VOICES = `
	{
		id: "en-US-AvaNeural",
		name: "Ava",
		tag: "Female · natural",
		default: false
	},
	{
		id: "en-US-EmmaNeural",
		name: "Emma",
		tag: "Female · bright",
		default: false
	},
	{
		id: "en-US-AndrewNeural",
		name: "Andrew",
		tag: "Male · warm",
		default: false
	},`;

/** [find, replace]. Each literal must occur exactly once in its file. */
const FILES = [
  {
    file: 'lib/index.js',
    entries: [
      // ---------- voice whitelist (src/host/voice/voices.ts) ----------
      ['const VOICES = [\n\t{\n\t\tid: "zh-CN-XiaoxiaoNeural",', `const VOICES = [${ENGLISH_VOICES}\n\t{\n\t\tid: "zh-CN-XiaoxiaoNeural",`],

      // ---------- whisper / sleep-talk instructions (src/host/whisper.ts) ----------
      [
        'const USER_TEXT = "随便说一句日常碎碎念，一句就好，20 字以内。";',
        'const USER_TEXT = "Say one short everyday thought out loud — just one sentence, under 20 words.";',
      ],
      [
        'const SLEEP_TALK_TEXT = "你正在睡觉，随便嘟囔一句梦话，一句就好，20 字以内；含糊、半梦半醒，不要清醒地回应任何人。";',
        'const SLEEP_TALK_TEXT = "You are asleep — mumble one short line in your sleep, just one sentence, under 20 words; sound drowsy and half-asleep, and do not answer anyone clearly.";',
      ],
      [
        'return "随便说一句日常碎碎念，一句就好，20 字以内。\\n这次会配一张表情包一起显示，图的内容是：" + meme.name + "（" + meme.desc + "）。\\n请让这句话和这张图的情绪/场景自然契合，像是配合画面说出来的；不要描述画面本身。";',
        'return "Say one short everyday thought out loud — just one sentence, under 20 words.\\nA meme will be shown alongside it this time; the image is:" + meme.name + " (" + meme.desc + ").\\nMake the line fit the mood and scene of that image naturally, as if you were saying it to match the picture; do not describe the picture itself.";',
      ],

      // ---------- persona assembly (src/host/persona.ts) ----------
      [
        'const HISTORY_TIMES_LINE = "【历史】你之前说过的话，前面标着 [月日 时:分]，那是那句话发生的时刻；它只是对话记录里的时间标注，不是你的说话格式。判断“多久以前”“隔了几天”时按它换算，别把隔了很久的话当成刚说过的。你的回复直接从正文开始，不要写时间、不要加方括号前缀。";',
        'const HISTORY_TIMES_LINE = "[History] Your earlier lines are prefixed with [month-day hour:minute], the moment that line was said; it is a timestamp in the transcript, not your speaking style. Use it to judge \\"how long ago\\" or \\"how many days passed\\", and never treat an old line as something you just said. Start your reply with the body text directly: no timestamp, no bracketed prefix.";',
      ],
      [
        'const nameLine = name$1 ? "你的名字是“" + name$1 + "”。" : "";',
        'const nameLine = name$1 ? "Your name is \\u201c" + name$1 + "\\u201d." : "";',
      ],

      // ---------- failure text shown inside the bubble ----------
      ['return "生成已取消";', 'return "generation was cancelled";'],
      ['return "输出达到上限，未产出正文";', 'return "hit the output limit before producing any text";'],
      ['return "模型未返回文本";', 'return "the model returned no text";'],
      ['return "未提供失败原因";', 'return "no failure reason given";'],
      // Same wording in whisper.ts and chat.ts: both reach the bubble, so both are replaced.
      ['\t\tmessage: "当前对话未配置模型"', '\t\tmessage: "no model is configured for this conversation"', 2],
      ['\t\tmessage: "LLM 服务不可用"', '\t\tmessage: "the LLM service is not available"', 2],

      // ---------- chat image instruction (src/host/chat.ts) ----------
      [
        'return "\\n\\n[配图] 回复结尾可选附一张表情包给用户看，从下列清单里挑最贴合当前语境的：\\n" + memeCatalog(pool) + "\\n挑中就在回复最后另起一行写 [图:名称]（名称原样照抄）；没有合适的就完全不要写这个标记。";',
        'return "\\n\\n[Meme] Optionally end the reply with one meme from the list below that best matches the current mood:\\n" + memeCatalog(pool) + "\\nIf you pick one, put [图:名称] on its own line at the end of the reply (copy the name exactly); if none fits, do not write the marker at all.";',
      ],

      // ---------- time context: slots, weekdays, day kind ----------
      [
        'const SLOTS = [\n\t[23, "深夜"],\n\t[19, "晚上"],\n\t[17, "傍晚"],\n\t[13, "下午"],\n\t[11, "中午"],\n\t[9, "上午"],\n\t[7, "早上"],\n\t[5, "清晨"],\n\t[0, "凌晨"]\n];',
        'const SLOTS = [\n\t[23, "late night"],\n\t[19, "night"],\n\t[17, "evening"],\n\t[13, "afternoon"],\n\t[11, "noon"],\n\t[9, "late morning"],\n\t[7, "morning"],\n\t[5, "early morning"],\n\t[0, "small hours"]\n];',
      ],
      ['\treturn "凌晨";', '\treturn "small hours";'],
      [
        'const WEEKDAYS = [\n\t"星期日",\n\t"星期一",\n\t"星期二",\n\t"星期三",\n\t"星期四",\n\t"星期五",\n\t"星期六"\n];',
        'const WEEKDAYS = [\n\t"Sunday",\n\t"Monday",\n\t"Tuesday",\n\t"Wednesday",\n\t"Thursday",\n\t"Friday",\n\t"Saturday"\n];',
      ],
      ['\treturn day === 0 || day === 6 ? "周末" : "工作日";', '\treturn day === 0 || day === 6 ? "weekend" : "weekday";'],

      // ---------- time context: holiday wording ----------
      [
        'if (delta > 0) return delta === 1 ? "明天就是" + entry.name : "快要过" + entry.name + "了";',
        'if (delta > 0) return delta === 1 ? "tomorrow is " + entry.name : entry.name + " is coming up";',
      ],
      ['\tif (delta === 0) return "今天是" + (entry.spoken ?? entry.name);', '\tif (delta === 0) return "today is " + (entry.spoken ?? entry.name);'],
      [
        '\tif (daysIn < span) return span - daysIn === 1 ? entry.name + "假期最后一天了" : "还在" + entry.name + "假期里";',
        '\tif (daysIn < span) return span - daysIn === 1 ? "last day of the " + entry.name + " holiday" : "still in the " + entry.name + " holiday";',
      ],
      [
        '\treturn rest <= 1 ? entry.name + "刚过完" : entry.name + "这么快就过完了";',
        '\treturn rest <= 1 ? entry.name + " just ended" : entry.name + " is already over";',
      ],
      [
        '\t\t\t\tclause: ahead === 1 ? "明天就放" + name$1 + "了" : "快要放" + name$1 + "了",',
        '\t\t\t\tclause: ahead === 1 ? "the " + name$1 + " starts tomorrow" : "the " + name$1 + " starts soon",',
      ],
      ['\t\t\t\tclause: name$1 + "开始了",', '\t\t\t\tclause: "the " + name$1 + " has started",'],
      ['\t\t\t\tclause: name$1 + "快结束了",', '\t\t\t\tclause: "the " + name$1 + " is almost over",'],
      ['\t\t\t\tclause: "正在放" + name$1,', '\t\t\t\tclause: "the " + name$1 + " is on",'],
      [
        '\t\t\tclause: rest <= 1 ? name$1 + "刚结束" : name$1 + "这么快就过完了",',
        '\t\t\tclause: rest <= 1 ? "the " + name$1 + " just ended" : "the " + name$1 + " is already over",',
      ],

      // ---------- time context: holiday names ----------
      ['name: "情人节"', 'name: "Valentine\'s Day"'],
      ['name: "跨年夜"', 'name: "New Year\'s Eve"'],
      ['name: "愚人节"', 'name: "April Fools\' Day"'],
      ['name: "青年节"', 'name: "Youth Day"'],
      ['name: "除夕"', 'name: "Lunar New Year\'s Eve"'],
      ['name: "元宵节"', 'name: "Lantern Festival"'],
      ['name: "春节"', 'name: "Spring Festival"'],
      ['spoken: "大年初一"', 'spoken: "Lunar New Year\'s Day"'],
      ['name: "中秋节"', 'name: "Mid-Autumn Festival"'],
      ['name: "国庆节"', 'name: "National Day"'],
      ['name: "元旦"', 'name: "New Year\'s Day"'],
      ['spoken: "新年第一天"', 'spoken: "the first day of the new year"'],
      ['name: "端午节"', 'name: "Dragon Boat Festival"'],
      ['name: "清明节"', 'name: "Qingming Festival"'],
      ['name: "劳动节"', 'name: "Labor Day"'],
      ['name: "儿童节"', 'name: "Children\'s Day"'],
      ['name: "七夕"', 'name: "Qixi Festival"'],
      ['name: "中元节"', 'name: "Ghost Festival"'],
      ['name: "龙抬头"', 'name: "Dragon Head Raising Day"'],
      ['name: "重阳节"', 'name: "Double Ninth Festival"'],
      ['name: "腊八节"', 'name: "Laba Festival"'],
      ['name: "小年"', 'name: "Little New Year"'],
      ['name: "寒假"', 'name: "winter break"'],
      ['name: "暑假"', 'name: "summer break"'],
      ['name: "妇女节"', 'name: "Women\'s Day"'],
      ['name: "教师节"', 'name: "Teachers\' Day"'],
      ['name: "建党节"', 'name: "Party Founding Day"'],
      ['name: "建军节"', 'name: "Army Day"'],
      ['name: "万圣夜"', 'name: "Halloween"'],
      ['name: "平安夜"', 'name: "Christmas Eve"'],
      ['name: "圣诞节"', 'name: "Christmas"'],

      // ---------- time context: the appended [Now] line ----------
      [
        '\treturn "【当下】现在是" + date.getFullYear() + "年" + (date.getMonth() + 1) + "月" + date.getDate() + "日" + (WEEKDAYS[day] ?? "星期?") + " " + pad2(hour) + ":" + pad2(date.getMinutes()) + "，" + timeSlotOf(hour) + "，" + dayKindOf(day) + (holiday ? "，" + holiday : "") + "。这只是背景，不必刻意报时，也别句句都提节日——多数时候正常说话就好，真贴切时才顺口带一句。";',
        '\treturn "[Now] it is " + date.getFullYear() + "-" + pad2(date.getMonth() + 1) + "-" + pad2(date.getDate()) + " " + (WEEKDAYS[day] ?? "unknown day") + " " + pad2(hour) + ":" + pad2(date.getMinutes()) + ", " + timeSlotOf(hour) + ", " + dayKindOf(day) + (holiday ? ", " + holiday : "") + ". This is background only: do not announce the date or time, and do not bring the holiday up in every line — most of the time just talk normally, and mention it only when it genuinely fits.";',
      ],

      // ---------- history timestamp prefix ----------
      [
        '\tconst date = (at.getFullYear() === now.getFullYear() ? "" : at.getFullYear() + "年") + (at.getMonth() + 1) + "月" + at.getDate() + "日";',
        '\tconst date = (at.getFullYear() === now.getFullYear() ? "" : at.getFullYear() + "-") + pad2(at.getMonth() + 1) + "-" + pad2(at.getDate());',
      ],
    ],
  },
  {
    file: 'runtime/electron-helper/shared-core.js',
    entries: [
      [
        'const msg = state.reason === "provider-missing" ? "当前对话未配置模型，碎碎念不可用" : "碎碎念生成失败" + (state.message ? "：" + state.message : "");',
        'const msg = state.reason === "provider-missing" ? "No model is configured for this conversation; whisper is unavailable" : "Whisper generation failed" + (state.message ? ": " + state.message : "");',
      ],
    ],
  },
];

const occurrences = (text, needle) => text.split(needle).length - 1;

const results = [];
const rewritten = [];

for (const { file, entries } of FILES) {
  const target = path.join(PKG, file);
  if (!fs.existsSync(target)) {
    results.push({ file, ok: false, note: 'missing' });
    continue;
  }
  const original = fs.readFileSync(target, 'utf8');
  let text = original;

  for (const [find, replace, expected = 1] of entries) {
    const hits = occurrences(original, find);
    if (hits === expected) {
      text = text.split(find).join(replace);
      results.push({ file, ok: true, note: `ok    ${replace.split('\n')[0].slice(0, 90)}` });
      continue;
    }
    // Idempotency: the English form already in place is a pass, not a stale anchor.
    if (hits === 0 && occurrences(original, replace) >= expected) {
      results.push({ file, ok: true, note: `already ${replace.split('\n')[0].slice(0, 90)}` });
    } else {
      results.push({ file, ok: false, note: `WARN  ${hits}/${expected} hit(s) for ${find.split('\n')[0].slice(0, 90)}` });
    }
  }

  if (text !== original) {
    const backup = target + '.en-backup';
    if (!fs.existsSync(backup)) fs.writeFileSync(backup, original, 'utf8');
    fs.writeFileSync(target, text, 'utf8');
    rewritten.push(target);
  }
}

let checkFailed = false;
for (const file of rewritten) {
  const checked = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8', windowsHide: true });
  if (checked.status !== 0) {
    checkFailed = true;
    console.log(`node --check: FAILED ${path.basename(file)}\n${checked.stderr ?? ''}`);
  }
}

for (const r of results) console.log(`  ${r.ok ? '' : '!! '}${path.basename(r.file)}: ${r.note}`);

const bad = results.filter((r) => !r.ok).length;
console.log(`\nnode --check: ${checkFailed ? 'failed' : 'clean'}`);
console.log(`files rewritten: ${rewritten.length}`);
if (checkFailed) process.exit(2);
if (bad > 0) {
  console.log(`${bad} anchor(s) no longer match — the bundle wording or structure changed; re-anchor those entries.`);
  process.exit(1);
}
console.log('All speech anchors matched (or were already English).');
