# SHIFT: Night Watch

**Seven turns. One generator. Keep Outpost 09 alive until dawn.**

SHIFT: Night Watch is a short browser puzzle made for [GitHub Game Off 2026](https://itch.io/jam/game-off-2026). You’re on the night shift at a remote outpost, and the generator can power only one system per turn. Every time you shift power, something else has to wait.

## How to play

1. Select **Oxygen**, **Beacon**, or **Cargo**. The dashed circuit shows where power would go, and the preview shows what would change.
2. Press **Confirm** to commit the move and spend one turn. You can change your selection without spending a turn.
3. Keep oxygen above zero, send **two beacon bursts by the end of turn 4**, and secure **three cargo locks by the end of turn 7**.

Click or tap the controls, or press **1** for Oxygen, **2** for Beacon, and **3** for Cargo. **Enter** confirms; **Esc** clears the preview.

## Run locally

Download or clone this repository, then open `index.html` in your browser. Keep the HTML, CSS, and JavaScript files together. No installation, build step, or API key is needed.

## Source and credits

The game uses plain HTML, CSS, and JavaScript. The outpost is painted with Canvas 2D, and sound effects are synthesized in the browser with Web Audio. The turn rules live in `game.js`.

**Author:** [JUDYLP](https://github.com/JUDYLP)  
**AI assistance:** OpenAI Codex and ChatGPT assisted with design and development, including code, visuals, audio, and testing. The game itself does not call any AI service. See [AI-USE.md](AI-USE.md) for details.
