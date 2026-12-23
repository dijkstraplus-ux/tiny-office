// Every word on the page, [Chinese, English].
let zh = true
export const setLang = (v) => { zh = v }
export const isZh = () => zh
const D = {
  name: ['摸鱼办公室', 'Tiny Office'],
  office: ['办公室', 'Office'], classroom: ['教室', 'Classroom'],
  bossPlate: ['老板', 'BOSS'], teacherPlate: ['班主任', 'TEACHER'], exit: ['下班', 'EXIT'],
  boardTitle: ['今日战况', 'Right now'], work: ['在干活', 'Working'], wait: ['等老板', 'Need you'], slack: ['在摸鱼', 'Slacking'], done: ['交活了', 'Finished'], err: ['崩了', 'Crashed'],
  classBoard: ['班级日报', 'Class report'], cWork: ['写作业', 'Studying'], cWait: ['举手', 'Hands up'], cSlack: ['开小差', 'Off task'], cErr: ['罚站', 'In trouble'], cDone: ['交卷', 'Handed in'],
  slogan: ['认真干活 按时下班', 'WORK HARD · LEAVE ON TIME'],
  poster: ['只要\n开始就好', 'JUST\nSHIP IT'], neon: ['摸鱼中', 'on break'],
  bossBtn: ['老板来了', 'Boss is coming'], teacherBtn: ['班主任来了', 'Teacher is coming'], photo: ['拍照', 'Photo'], clip: ['录一段', 'Record'],
  names: ['任务名', 'Task names'], light: ['光线', 'Light'], auto: ['跟着现在的时间', 'Follow the clock'], day: ['白天', 'Day'], night: ['晚上', 'Night'],
  openSession: ['打开会话', 'Open session'], goAnswer: ['去处理', 'Go answer'], goLook: ['去看看', 'Have a look'], close: ['关闭', 'Close'],
  untitled: ['没有标题的会话', 'Untitled session'],
  stRunning: ['正在干活', 'Working'], stWaiting: ['在等你处理', 'Waiting for you'], stError: ['中断了', 'Stopped with an error'], stIdle: ['没在干活', 'Idle'], stDone: ['做完了，等你看', 'Finished — have a look'],
  acts: { thinking: ['在想', 'Thinking'], files: ['在读写文件', 'Working on files'], command: ['在跑命令', 'Running a command'], search: ['在找东西', 'Searching'], web: ['在上网查', 'On the web'], tool: ['在用工具', 'Using a tool'], agents: ['在带帮手', 'Working with helpers'] },
  justNow: ['刚刚有动静', 'Active just now'], minAgo: ['{n} 分钟前有动静', 'Active {n} min ago'], hourAgo: ['{n} 小时前有动静', 'Active {n} h ago'],
  empty: ['还没有人来上班', 'Nobody is at work yet'], tryDemo: ['看看演示', 'See a demo'], demoOn: ['演示数据', 'Demo data'], leaveDemo: ['退出演示', 'Leave demo'],
  more: ['还有 {n} 个没坐下', '{n} more not shown'],
  loadFail: ['读不到会话', 'Could not read the sessions'], retry: ['重试', 'Retry'],
  noGl: ['这台设备显示不了 3D 画面，先看名单', 'No 3D on this device — here is the list'],
  caption: ['写在照片上的话', 'Caption'], another: ['换一句', 'Another'], withNames: ['带上任务名', 'Show task names'], copyImg: ['复制图片', 'Copy image'], saveImg: ['保存图片', 'Save image'], saveClip: ['保存视频', 'Save video'], again: ['重录', 'Record again'],
  copied: ['图片已复制，可以直接粘贴', 'Image copied — paste it anywhere'], copyFail: ['复制不了，请用保存', 'Could not copy — save it instead'], saved: ['已保存到下载', 'Saved to Downloads'],
  recording: ['正在录', 'Recording'], stop: ['取消', 'Cancel'], noRec: ['这里录不了视频，可以拍照', 'Recording is not available here — take a photo'],
  footer: ['Mira · 摸鱼办公室', 'Mira · Tiny Office'],
  sum: ['{a} 个在干活', '{a} working'], sumW: ['{a} 个等老板', '{a} waiting'], sumI: ['{a} 个在摸鱼', '{a} slacking'], sumE: ['{a} 个崩了', '{a} crashed'], sumD: ['{a} 个交活了', '{a} finished'],
  csum: ['{a} 个在写作业', '{a} studying'], csumW: ['{a} 个举手', '{a} with hands up'], csumI: ['{a} 个开小差', '{a} off task'], csumE: ['{a} 个罚站', '{a} in trouble'], csumD: ['{a} 个交卷', '{a} handed in'],
}
export const W = (k, v) => { let s = (D[k] || [k, k])[zh ? 0 : 1]; if (v) for (const n in v) s = s.replace(`{${n}}`, v[n]); return s }

/** What it is at, in words; nothing for a kind it has no word for. */
export const actWord = (k) => D.acts[k]?.[zh ? 0 : 1] || ''

const SAY = {
  waiting: [['老板，签个字', '就等您一句话了', '您看这样行吗', '批一下嘛', '老板在吗'], ['Boss, sign here?', 'Just need a yes', 'Is this OK?', 'Got a minute?']],
  raise: [['老师我会！', '老师！老师！', '老师，这题怎么选', '我举半天了'], ['Me! Me!', 'Teacher?', 'Which one is it?', 'My arm is tired']],
  error: [['崩了…', '它自己坏的', '刚才还好好的', '我什么都没动'], ['It broke…', 'It worked a minute ago', "I didn't touch it"]],
  punish: [['我错了…', '下次一定', '是它先报错的'], ['My bad…', 'Never again', 'It started it']],
  idle: [['再歇五分钟', '有活叫我', '今天的鱼真多', '这咖啡不错', '带薪的，不着急'], ['Five more minutes', 'Call me if you need me', 'Good coffee', 'Still on the clock']],
  idleC: [['下课叫我', '别告诉老师', '这集好看', '几点放学'], ['Wake me at the bell', "Don't tell", 'When do we go home?']],
  running: [['快了快了', '马上就好', '别催', '最后一个 bug', '这次一定行'], ['Almost there', 'Any second now', 'One last bug', 'This time for sure']],
  runningC: [['快写完了', '别抄我的', '这题我会'], ['Almost done', "Don't copy me", 'I know this one']],
  ready: [['做完啦，看一眼', '请过目', '验收一下'], ['All done, have a look', 'Ready for you', 'Please check']],
  done: [['搞定！', '交活！', '下一个！'], ['Done!', 'Shipped!', 'Next!']],
  panic: [['在写了在写了！', '我一直在干活', '马上交！'], ['Working! Working!', 'I never stopped', 'Almost done, boss!']],
  boss: [['嗯，都在忙', '挺好', '继续'], ['Good, good', 'Carry on', 'Hmm.']],
  teacher: [['谁在说话', '我看着呢', '继续，别管我'], ['Who was talking?', 'I am watching', 'Carry on. Ignore me.']],
}
export const say = (k, seed) => { const l = SAY[k][zh ? 0 : 1]; return l[Math.floor(seed * 9973) % l.length] }
const CAP = {
  office: [['我下班了，它们没有', '我先走，你们继续', '老板不在的时候', '今天也在认真带团队', '谁在干活，一眼就知道'], ["I clocked out. They didn't.", 'My team never asks for equity', "When the boss isn't looking", 'Managing a very small office']],
  classroom: [['你们是我带过最好的一届', '全班就你最认真', '全班都在等下课', '今天作业有点多'], ["Best class I've ever had", 'One of you is actually working', 'Everyone is waiting for the bell', 'So much homework today']],
  officeClip: [['老板来了，AI 也一样', '老板来之前，和老板来之后'], ['AI is just like us', 'Before and after the boss walks in']],
  classroomClip: [['后门那个窗户，懂的都懂', '班主任来了'], ['You know that window', 'Teacher at the back door']],
}
export const captions = (k) => CAP[k].map ? CAP[k][zh ? 0 : 1] : []
