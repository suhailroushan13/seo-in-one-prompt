// OpenNext config for Cloudflare Workers. No ISR / revalidate / "use cache" in
// this app, so no incremental cache (R2) is configured.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({});
