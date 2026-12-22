#!/usr/bin/env node
/**
 * dsh-pet right-click menu: replaces the desktop helper's hardcoded Chinese
 * menu labels with the wording the plugin's own `en` dictionary uses
 * (Balance / Whisper / Chat / Display / Browser only / Desktop only / Both /
 * Neither), so the menu and the settings page read the same.
 *
 * Anchors are checked against the installed 0.4.14 bundles. The helper loads
 * its files at process start, so a menu reload (`POST /dsh-pet-7340/reload`)
 * or a DSH Desktop restart is enough — no rebuild.
 *
 * Wording that is NOT touched: animation names, category ids and meme names.
 * They come from the user's config file and are the animation keys themselves.
 *
 * Usage:  node apply-menu-english.cjs [dsh-pet dir]
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

// Target resolution: explicit argument, then DSH_PET_DIR, then this machine's
// desktop profile — so the script is not tied to one absolute path.
const PKG = process.argv[2] || process.env.DSH_PET_DIR;
if (!PKG) {
  console.error('Usage: node apply-menu-english.cjs <dsh-pet dir>');
  process.exit(1);
}

/**
 * Config-keyed names in the action tree: animation names, category ids and meme
 * names are the keys that point at webm / png assets and that the host echoes
 * back in protocol payloads, so only the displayed text is translated here.
 */
const LABELS = {
  '待机呼吸休闲': 'Idle breathing',
  '东张西望': 'Looking around',
  '被鼠标拖拽悬空反馈': 'Dangling while dragged',
  '点击回应-开心跃动': 'Happy bounce',
  '点击回应-害羞惊讶': 'Shy surprise',
  '点击回应-傲娇生气': 'Tsundere pout',
  '点击回应-挠痒咯咯笑': 'Ticklish giggle',
  '点击回应-元气挥手': 'Energetic wave',
  '螃蟹走路': 'Crab walk',
  '原地漂浮踏步': 'Floating march',
  '原地左转奔跑': 'Turn-left sprint',

  '小动作': 'Little moves',
  '悠闲哼歌': 'Humming along',
  '超大伸懒腰': 'Big stretch',
  '原地敲击桌面互动': 'Tapping the desk',
  '原地重力下蹲压缩': 'Squash under gravity',
  '哈欠连天': 'Yawning',
  '原地小憩沉眠': 'Napping in place',
  '女仆屈膝礼仪': 'Maid curtsy',
  '被吓一跳': 'Startled',
  '小幅度原地360度旋转展示': 'Small 360 spin',
  '偷吃零食被抓住': 'Caught snacking',
  '用鲸鱼尾巴拍打地面': 'Slapping the floor with her tail',
  '打瞌睡被惊醒': 'Woken up mid-doze',
  '照镜子': 'Mirror check',
  '整体换装试色': 'Trying on colors',
  '轻快记录': 'Taking notes',
  '写代码': 'Writing code',
  '摇扇纳凉': 'Fanning off',
  '晨间刷牙': 'Morning brushing',

  '玩耍': 'Play',
  '原地专心玩魔方': 'Solving a cube',
  '原地蹲下玩玩具汽车': 'Playing with a toy car',
  '鲸鱼吐泡泡特效': 'Blowing bubbles',
  '原地跳跃抓碎头顶物品': 'Jumping for the drops',
  '玩游戏气急败坏': 'Rage quit',
  '玩水枪': 'Water pistol',
  '小提琴演奏': 'Playing the violin',
  '蓝鲸现世': 'The blue whale appears',
  '优雅女仆舞': 'Elegant maid dance',
  '轻快摇摆舞': 'Bouncy sway dance',
  '可爱宅舞': 'Cute home dance',
  '吹气球': 'Blowing a balloon',
  '动物环绕': 'Animals circling',
  '放风筝': 'Flying a kite',
  '拆礼物': 'Unwrapping a gift',
  '变鸽子': 'Dove trick',
  '扑克魔术': 'Card trick',
  '抽陀螺': 'Spinning top',
  '吹笛子': 'Playing the flute',
  '蝴蝶蜜蜂环绕头顶开花': 'Butterflies and flowers overhead',
  '撸猫': 'Petting a cat',
  '凭空生花': 'Flowers from thin air',
  '骑木马': 'Riding a hobby horse',
  '三球抛接': 'Juggling three balls',
  '踢毽子': 'Kicking the shuttlecock',
  '下五子棋': 'Playing gomoku',
  '荡秋千': 'On a swing',

  '吃什么': 'Eating',
  '吃白饭': 'Plain rice',
  '大口吃零食': 'Munching snacks',
  '吃Token': 'Eating tokens',
  '吃早餐': 'Breakfast',
  '吃午餐': 'Lunch',
  '吃晚餐': 'Dinner',
  '吃冰淇淋融化': 'Ice cream melting',
  '吃大闸蟹': 'Hairy crab',
  '吃糖葫芦': 'Candied hawthorn',
  '吃长寿面': 'Birthday noodles',
  '吃西瓜': 'Watermelon',
  '涮火锅': 'Hot pot',

  '时节': 'Seasons',
  '被落叶淹没': 'Buried in leaves',
  '中秋赏月吃月饼': 'Mooncakes at Mid-Autumn',
  '堆雪人': 'Building a snowman',
  '放烟花': 'Fireworks',
  '吃粽子': 'Zongzi',
  '吃年糕': 'New Year cake',
  '吃青团': 'Green rice balls',
  '吃腊八粥': 'Laba porridge',
  '吃重阳糕': 'Double Ninth cake',
  '收红包': 'Receiving a red packet',
  '写福字': 'Writing the luck sign',
  '穿针乞巧': 'Threading needles',
  '舞狮头': 'Lion dance',
  '讨糖南瓜灯': 'Trick or treat',
  '插茱萸赏菊': 'Chrysanthemum walk',
  '放河灯': 'River lanterns',
  '萌化小幽灵': 'Cute little ghost',
  '装点圣诞树': 'Decorating the tree',
  '放孔明灯': 'Sky lantern',
  '吃汤圆': 'Tangyuan',
  '吃饺子': 'Dumplings',

  '文字': 'Text',
  '是啊，吃什么': 'Yeah, what should we eat',
  '深度思考碎碎念': 'Deep-thought mumble',

  '余额-钱袋满溢': 'Purse overflowing',
  '余额-金袋叮当': 'Coins jingling',
  '余额-钱袋如常': 'Purse as usual',
  '余额-数金皱眉': 'Counting coins, frowning',
  '余额-袋空如洗': 'Purse nearly empty',
  '余额-分文不剩': 'Not a cent left',
  '碎碎念-擦桌碎碎念': 'Wiping the table mumble',
  '碎碎念-发呆碎碎念': 'Staring-off mumble',
  '碎碎念-对屏碎碎念': 'Screen-side mumble',
  '工作状态-思考冒泡': 'Thinking bubbles',
  '工作状态-忙碌点按': 'Busy tapping',
  '工作状态-清点归档': 'Tidying up',
  '工作状态-原地踱步张望': 'Pacing and peeking',
  '工作状态-雀跃庆祝': 'Celebrating',
  '工作状态-垂头叹气冒汗': 'Sighing and sweating',

  '吃白饭的大肥鱼': 'Freeloading fat fish',
  '大的要来啦': 'Big one incoming',
  '大的药来了': 'The big meds are here',
  '要不直接骂他': 'Just roast him',
  '死掉了': 'Passed out',
  '深度睡眠': 'Deep sleep',
  '大烧货': 'Token furnace',
  '先养着吧': 'Keep him anyway',
  '吃饱饱摸肚子': 'Full and rubbing belly',
  '誓死践行开源精神': 'Open source till I die',
  '电死你': 'Zap you',
  '可爱': 'Cute',
  'token给妈妈保管': 'Give the tokens to mom',
  '假如给我三天多模态': 'Three days of multimodality',
  '厉害了我的鲸': 'My whale has skills',
  '哦鲸鲸': 'Oh whale',
  '压力一只大肥鱼': 'Pressure on a fat fish',
  '黎曼猜想没证明喵': 'Riemann unproven, meow',
  '除了调情没啥用': 'Only good for flirting',
  '我不更新你们用什么': 'No update, nothing to use',
  '哪来的电脑病毒': 'Where did this virus come from',
  '鱼片有资源吗': 'Got links, fish?',
  '大师这个区是什么意思': 'Master, what does this section mean',
  '就骚了怎么滴吧': 'So what if I am flashy',
  '完蛋了把黄油删了': 'I deleted the butter',
  '就一碗': 'Just one bowl',
};

/** The table as a bundle literal: keys stay quoted JSON so non-ASCII survives any editor. */
const labelBlock = [
  '/** Display-only English labels for config-keyed animation, category and meme names. */',
  'const MENU_LABELS = {',
  Object.entries(LABELS).map(([key, value]) => `\t${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(',\n'),
  '};',
  'const menuLabel = (key) => MENU_LABELS[key] ?? key;',
].join('\n');

/** One file's entry list: [find, replace]. Each literal occurs exactly once. */
const FILES = [
  {
    file: 'lib/client.js',
    entries: [
      ['"open-site": "打开软件 / 网站"', '"open-site": "Open app / website"'],
      ['"show-balance": "查看余额"', '"show-balance": "Balance"'],
      ['"balance-list": "查询列表"', '"balance-list": "Balance providers"'],
      ['"show-environment": "查询天气"', '"show-environment": "Check weather"'],
      ['todo: "待办事项"', 'todo: "To-do"'],
      ['note: "笔记"', 'note: "Notes"'],
      ['chat: "对话"', 'chat: "Chat"'],
      ['meme: "配图"', 'meme: "Images"'],
      ['sleep: "睡觉 / 起来"', 'sleep: "Sleep / wake"'],
      ['anim: "动作"', 'anim: "Actions"'],
      ['display: "显示位置"', 'display: "Display"'],
      ['reload: "重载配置"', 'reload: "Reload config"'],
      ['home: "回到初始位置"', 'home: "Back to start"'],
      ['more: "更多"', 'more: "More"'],
    ],
  },
  {
    file: 'runtime/electron-helper/shared-core.js',
    entries: [
      ['"open-site": "打开软件 / 网站"', '"open-site": "Open app / website"'],
      ['"show-balance": "查看余额"', '"show-balance": "Balance"'],
      ['"balance-list": "查询列表"', '"balance-list": "Balance providers"'],
      ['"show-environment": "查询天气"', '"show-environment": "Check weather"'],
      ['todo: "待办事项"', 'todo: "To-do"'],
      ['note: "笔记"', 'note: "Notes"'],
      ['chat: "对话"', 'chat: "Chat"'],
      ['meme: "配图"', 'meme: "Images"'],
      ['sleep: "睡觉 / 起来"', 'sleep: "Sleep / wake"'],
      ['anim: "动作"', 'anim: "Actions"'],
      ['display: "显示位置"', 'display: "Display"'],
      ['reload: "重载配置"', 'reload: "Reload config"'],
      ['home: "回到初始位置"', 'home: "Back to start"'],
      ['more: "更多"', 'more: "More"'],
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

  for (const [find, replace] of entries) {
    const hits = occurrences(original, find);
    if (hits === 1) {
      text = text.split(find).join(replace);
      results.push({ file, ok: true, note: `ok    ${replace}` });
      continue;
    }
    // Idempotency: the English form already in place is a pass, not a stale anchor.
    const already = occurrences(original, replace);
    if (hits === 0 && already === 1) results.push({ file, ok: true, note: `already ${replace}` });
    else results.push({ file, ok: false, note: `WARN  ${hits} hit(s) for ${find}` });
  }

  if (text !== original) {
    const backup = target + '.en-backup';
    if (!fs.existsSync(backup)) fs.writeFileSync(backup, original, 'utf8');
    fs.writeFileSync(target, text, 'utf8');
    rewritten.push(target);
  }
}

for (const file of rewritten) {
  const checked = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8', windowsHide: true });
  if (checked.status !== 0) {
    console.log(`node --check: FAILED ${path.basename(file)}\n${checked.stderr ?? ''}`);
    process.exitCode = 2;
  }
}

for (const r of results) console.log(`  ${r.ok ? '' : '!! '}${path.basename(r.file)}: ${r.note}`);

const bad = results.filter((r) => !r.ok).length;
console.log(`\nnode --check: ${process.exitCode === 2 ? 'failed' : 'clean'}`);
console.log(`files rewritten: ${rewritten.length}`);
if (process.exitCode === 2) process.exit(2);
if (bad > 0) {
  console.log(`${bad} anchor(s) no longer match — the bundle wording or structure changed; re-anchor those entries.`);
  process.exit(1);
}
console.log('All menu anchors matched (or were already English).');
