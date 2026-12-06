# Office model asset

`office-web.glb.b64.00` … `.12` are base64 text chunks of the spaced
animated office model (6,769,360 bytes, sha256
f9523c417deca0a52221a73e354f368eb20d15809c7c07f1cdccfbab8e030bbf).
They are stored as text so the model lives exportably in this repo.

`npm run build` / `npm run build:cf` run `scripts/decode-office.mjs`,
which reassembles and hash-verifies the chunks into
`public/office/office-web.glb` (gitignored) for the /office page.

Animation contract: 44 clips, AgentXX_Anim + AgentXX_Root, 18.04s,
play all simultaneously looping. Robot nodes Agent01-Agent22.
Roof sign reads "AI Agent Land Development".
