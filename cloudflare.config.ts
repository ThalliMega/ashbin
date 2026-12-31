import { defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "ashbin",
		compatibilityDate: "2026-12-31",
		observability: {
			enabled: true,
			logs: { enabled: true },
			traces: { enabled: true, headSamplingRate: 0.05 },
			issues: { enabled: true },
		},
		workersDev: false,
		cache: {
			enabled: true,
		},
		env: {},
	},
});
