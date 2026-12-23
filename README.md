# Tiny Office

English | [Chinese](README.zh-CN.md)

A community plugin for Mira. Watch your agents at work. Every session becomes a little robot in a 3D office or classroom, and you can tell at a glance who is busy, who is waiting for you, and who is slacking off.

![Tiny Office](pro.mira/assets/cover.png)

## What you see

| Session | In the office | In the classroom |
|---|---|---|
| Running | Types at a desk | Writes at a desk |
| Waiting for you | Queues at the boss's desk with a paper to sign | Stands on the chair with a hand up |
| Stopped with an error | The laptop smokes | Stands at the back wall |
| Idle, active in the last 24 hours | Naps, fishes, dances, plays table tennis | Naps, reads comics, chats |

The coat colour is the agent; the head and hat belong to the session, so the same session always looks the same.

## What you can do

- **Click a robot** to see its task, and open the session from there. Click a count at the top to step through that group.
- **Boss is coming**: everyone who is slacking runs back to a desk and pretends to work. In the classroom, the teacher looks in through the back-door window.
- **Photo** and **Record** make a 3:4 picture or a short clip with your own caption. Task names are left out unless you turn them on.
- Drag to turn the room, scroll to zoom, double-click to reset. The light follows the clock, or stays on day or night.

With no sessions yet, the page offers a demo, marked as demo data.

## Permission

`session:read`: session titles, agents, states, folder names and last activity times. Never the conversation. The page has no network access, and pictures and clips are made on your computer.

Needs Mira 0.0.910 or later, on the desktop app or in the browser.

## Build

```sh
npm ci && npm run build
```

Built with [three.js](https://threejs.org) (MIT); all models and textures are generated in code.

The page in `pro.mira/ui/build` is built from `src/`.

## License

MIT
