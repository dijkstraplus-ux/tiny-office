// Made-up sessions for an empty office — always shown with a 「演示数据」 mark.
import { isZh } from './words.js'
const T = [
  ['claude', 'running', '重写登录页的动画', 'Rework the sign-in animation'], ['codex', 'running', '给接口补单元测试', 'Unit tests for the API'], ['claude', 'waiting', '发布前确认版本号', 'Confirm the version to ship'],
  ['antigravity', 'running', '整理用户访谈纪要', 'Summarise user interviews'], ['claude', 'done', '翻译帮助文档', 'Translate the help docs'], ['codex', 'idle', '清理旧的样式文件', 'Clean up old styles'], ['kimi', 'running', '竞品功能对比表', 'Compare competitor features'],
  ['claude', 'error', '跑数据迁移脚本', 'Run the data migration'], ['grok', 'idle', '收集热门话题', 'Collect trending topics'], ['qwen', 'idle', '周报初稿', 'Draft the weekly report'], ['claude', 'running', '修复支付页报错', 'Fix the payment page'], ['opencode', 'waiting', '选一个配色方案', 'Pick a colour scheme'], ['claude', 'idle', '压缩图片资源', 'Shrink image assets'],
]
/** What each is at, shown once the plugin asks Mira for it (`session:activity`, planned for 1.3.0). Until then the demo shows no more than the real thing. */
const TELLS = false
const ACTS = ['files', 'command', 'thinking', 'search', 'files', 'web', 'thinking']
export class Demo {
  constructor() { this.t = 0; this.rows = T.map(([agent, status, a, b], i) => ({ key: `demo-${i}`, agent, status, title: isZh() ? a : b, folder: 'demo', updatedAt: Date.now() - i * 4e5, ...(TELLS ? { activity: ACTS[i % ACTS.length] } : {}) })) }
  /** Every few seconds somebody finishes, asks, or starts. */
  tick(dt) {
    this.t += dt; if (this.t < 7) return false; this.t = 0
    const pick = (s) => { const l = this.rows.filter(r => r.status === s); return l[Math.floor(Math.random() * l.length)] }
    const n = (s) => this.rows.filter(r => r.status === s).length
    if (TELLS) for (const r of this.rows) if (Math.random() < 0.4) r.activity = ACTS[Math.floor(Math.random() * ACTS.length)]
    const set = (r, s) => { if (r) { r.status = s; r.updatedAt = Date.now() } }
    const roll = Math.random()
    if (n('waiting') > 2) set(pick('waiting'), 'running'); else if (n('done') > 1) set(pick('done'), 'idle'); else if (roll < 0.36 && n('running') > 2) set(pick('running'), 'done'); else if (roll < 0.62 && n('running') > 2) set(pick('running'), 'waiting'); else if (roll < 0.7 && !n('error')) set(pick('running'), 'error'); else if (roll < 0.8 && n('error')) set(pick('error'), 'running'); else set(pick('idle'), 'running')
    return true
  }
}
