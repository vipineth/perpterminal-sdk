import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

// https://vitejs.dev/config/
export default defineConfig({
	plugins: [react(), tsconfigPaths()],
	resolve: {
		alias: {
			// Force @/ to resolve to the perp-sdk src directory when imported from there
			"@": path.resolve(__dirname, "../perp-sdk/src"),
		},
	},
	server: {
		fs: {
			allow: [path.resolve(__dirname, "../..")],
		},
	},
	// Optimize deps to ensure sdk is handled correctly if needed
	optimizeDeps: {
		include: ["@perp-sdk/core"],
	},
});
