<script lang="ts">
	import './layout.css';
	import { resolve } from '$app/paths';
	import { initAnalytics } from '#lib/analytics.js';
	import Header from '#lib/components/Header.svelte';
	import { lifeList } from '#lib/state/life-list.svelte.js';
	import { ModeWatcher } from 'mode-watcher';
	import { onMount } from 'svelte';
	import { online } from 'svelte/reactivity/window';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	onMount(initAnalytics);
	onMount(() => lifeList.load());
</script>

<ModeWatcher themeColors={{ light: '#ffffff', dark: '#0a0a0a' }} />

<div class="flex min-h-svh flex-col">
	<Header />

	<div role="status">
		{#if online.current === false}
			<p class="border-b bg-muted px-4 py-2 text-center text-sm">
				You're offline. Your <a class="underline" href={resolve('/life-list')}>life list</a> still works,
				but maps and new sightings need a connection.
			</p>
		{/if}
	</div>

	<main class="flex flex-1 items-stretch">
		{@render children()}
	</main>

	<footer class="border-t p-4 text-center text-sm text-muted-foreground">
		Bird data from <a class="underline" href="https://ebird.org" target="_blank" rel="noreferrer">
			eBird
		</a>. This is a portfolio project. Nathan Tipton, {new Date().getFullYear()}
	</footer>
</div>
