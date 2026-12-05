import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Default config: no R2/KV incremental cache. This app is a single-operator
// dynamic tool (every page reads the database), so there is no ISR/SSG cache
// to persist. Add an incremental cache override here if static/ISR routes
// are introduced later.
export default defineCloudflareConfig();
