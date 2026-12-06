# Susquehanna walkthrough asset

`susquehanna-html5.tar.gz.b64.00` … `.10` are base64 text chunks of the
Armory HTML5 walkthrough tarball (30,724,000 bytes, sha256
41febbb8cbb895d8f6c23436259c58172cb67f1116bd01dc143e50ccdf3666a8).
They are stored as text so the build lives exportably in this repo.

`npm run decode:susquehanna` reassembles, hash-verifies and extracts
them into `public/susquehanna/` (gitignored). The build scripts run it
automatically. The owner-gated page is `/office/susquehanna`; the game
assets sit outside the public `/assets/` prefix so the proxy owner
gate covers them too.

Source: BlenderGIS + OpenTopography SRTM terrain at 39.989192,
-76.463430, glass office with the 22 Land Development agents inside,
published with Armory (HTML5). Controls: click mouse look, WASD,
Shift run, F fly, E/Space up, Q down, 1-4 teleports. Ground height is
clamped from the DEM grid; Oimo physics (kinematic character capsule)
resolves horizontal collision against the building walls and core.
