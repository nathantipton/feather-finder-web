<script lang="ts">
	import './layout.css';
	import { beforeNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { updated } from '$app/state';
	import { initAnalytics } from '#lib/analytics.js';
	import Header from '#lib/components/Header.svelte';
	import { lifeList } from '#lib/state/life-list.svelte.js';
	import { ModeWatcher } from 'mode-watcher';
	import { onMount } from 'svelte';
	import { online } from 'svelte/reactivity/window';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	/*
	 * An installed app is rarely reloaded, so links do that once there is a new version. Not for
	 * other navigation, as the map changes the address all the time, and not when that would lose
	 * the choice to only see new birds.
	 */
	beforeNavigate(({ type, to, willUnload }) => {
		if (!updated.current || willUnload || type !== 'link' || !to) return;
		if (online.current !== false && !lifeList.onlyNew) location.href = to.url.href;
	});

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
