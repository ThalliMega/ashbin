import { cf, finalize } from "@astrojs/cloudflare/fetch";
import type { Fetchable } from "astro";
import { astro, FetchState } from "astro/fetch";

function parseAccept(header: string): Array<string> {
	return header
		.split(",")
		.map((part) => {
			const [rawTag, ...params] = part.trim().split(";");
			const tag = rawTag.trim();
			if (!tag || tag === "*") {
				return null;
			}

			// 解析 q 值，未指定时默认为 1.0
			let quality = 1.0;
			for (const param of params) {
				const [key, value] = param.trim().split("=");
				if (key?.toLowerCase() === "q" && value) {
					const parsedQ = Number.parseFloat(value);
					if (!Number.isNaN(parsedQ)) {
						quality = Math.max(0, Math.min(1, parsedQ));
					}
				}
			}

			return { tag, quality };
		})
		.filter((item) => item !== null && item.quality > 0)
		.sort((a, b) => b!.quality - a!.quality)
		.map((item) => item!.tag);
}

async function asset(request: Request) {
	const state = new FetchState(request);
	const res = await astro(state);
	if (res.headers.get("Content-Type") === "text/html") {
		res.headers.set("Content-Type", "text/html; charset=utf-8");
	}
	res.headers.set(
		"Cache-Control",
		"public, max-age=3600, stale-while-revalidate=3600, stale-if-error=3600",
	);
	res.headers.set("cloudflare-cdn-cache-control", "public, max-age=2592000");
	res.headers.append("Vary", "Accept-Language, Accept-Encoding");
	return res;
}

export default {
	async fetch(request: Request) {
		const url = new URL(request.url);
		const accept = request.headers.get("Accept");
		if (accept) {
			const accepts = parseAccept(accept);
			if (!accepts.includes("text/html")) {
				return asset(request);
			}
		}

		const LANGS = new Set(["zh", "en"]);
		const langStr = request.headers.get("Accept-Language") ?? "en";
		const acceptLang = parseAccept(langStr);
		acceptLang.push("en");
		for (const lang of acceptLang) {
			const intl = new Intl.Locale(lang);
			if (LANGS.has(intl.language)) {
				const i18nUrl = `${url.origin}/${intl.language}${url.pathname}`;
				const newReq = new Request(i18nUrl, request);
				const response = await asset(newReq);
				if (response.status === 404) {
					const newReq = new Request(
						`${url.origin}/${intl.language}/not-found`,
						request,
					);
					return asset(newReq);
				} else {
					return response;
				}
			}
		}
		const newReq = new Request(`${url.origin}/en/not-found`, request);
		return asset(newReq);
	},
} satisfies Fetchable;
