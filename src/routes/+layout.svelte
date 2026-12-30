<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>




<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}

<style>
	:root {
		--bg-parchment-top: #faf6ef;
		--bg-parchment-bottom: #f3ebdd;
		--surface-ivory: #fffdf9;
		--surface-inset: #f6efe4;
		--surface-inset-hover: #efe4d3;
		--border-warm: #e6dac8;
		--border-strong: #d4c2aa;
		--ink-primary: #1f1915;
		--ink-muted: #66584d;
		--accent-terracotta: #c24127;
		--accent-terracotta-hover: #a6331c;
		--accent-terracotta-soft: rgba(194, 65, 39, 0.09);
		--sale-ink: #1f5e3b;
		--sale-bg: #e3f2e8;
		--sale-border: #b9dec6;
		--error-ink: #9e2a2b;
		--error-bg: #fdf2f2;
		--error-border: #f5c2c2;
		--shadow-card:
			0 12px 32px -12px rgba(45, 30, 15, 0.1),
			0 2px 6px -2px rgba(45, 30, 15, 0.05);
		--shadow-composer:
			0 12px 28px -12px rgba(45, 30, 15, 0.12),
			0 1px 4px rgba(45, 30, 15, 0.05);
		--font-display: 'Fraunces', Georgia, serif;
		--font-sans: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
	}

	:global(html) {
		scroll-behavior: smooth;
	}

	:global(*, *::before, *::after) {
		box-sizing: border-box;
	}

	:global(body) {
		min-height: 100vh;
		min-width: 320px;
		margin: 0;
		font-family: var(--font-sans);
		color: var(--ink-primary);
		line-height: 1.6;
		-webkit-font-smoothing: antialiased;
		background-color: var(--bg-parchment-top);
		background-image:
			radial-gradient(circle at 12% 8%, rgba(235, 174, 125, 0.18), transparent 34rem),
			radial-gradient(circle at 88% 14%, rgba(164, 198, 170, 0.15), transparent 30rem),
			radial-gradient(circle at 82% 88%, rgba(224, 162, 120, 0.15), transparent 36rem),
			linear-gradient(180deg, var(--bg-parchment-top) 0%, var(--bg-parchment-bottom) 100%);
		background-attachment: fixed;
	}

	:global(:focus-visible) {
		outline: 2px solid var(--accent-terracotta);
		outline-offset: 2px;
	}
</style>
