<script lang="ts">
	import './layout.css';
	import { initAnalytics } from '#lib/analytics.js';
	import Header from '#lib/components/Header.svelte';
	import { lifeList } from '#lib/state/life-list.svelte.js';
	import { ModeWatcher } from 'mode-watcher';
	import { onMount } from 'svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	onMount(initAnalytics);
	onMount(() => lifeList.load());
</script>

<ModeWatcher themeColors={{ light: '#ffffff', dark: '#0a0a0a' }} />

<div class="flex min-h-svh flex-col">
	<Header />

	<main class="flex flex-1 items-stretch">
		{@render children()}
	</main>

	<footer class="border-t p-4 text-center text-sm text-muted-foreground">
		Bird data from <a class="underline" href="https://ebird.org" target="_blank" rel="noreferrer">
			eBird
		</a>. This is a portfolio project. Nathan Tipton, {new Date().getFullYear()}
	</footer>
</div>
