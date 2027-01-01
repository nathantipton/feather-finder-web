<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.js';
	import BinocularsIcon from '@lucide/svelte/icons/binoculars';
	import ListChecksIcon from '@lucide/svelte/icons/list-checks';
	import MapPinIcon from '@lucide/svelte/icons/map-pin';
	import MoonIcon from '@lucide/svelte/icons/moon';
	import SearchIcon from '@lucide/svelte/icons/search';
	import SunIcon from '@lucide/svelte/icons/sun';
	import XIcon from '@lucide/svelte/icons/x';
	import { toggleMode } from 'mode-watcher';
	import SearchBar from './SearchBar.svelte';

	const links = [
		{ route: '/notable', label: 'Sightings', icon: BinocularsIcon },
		{ route: '/hotspots', label: 'Hotspots', icon: MapPinIcon },
		{ route: '/life-list', label: 'Life list', icon: ListChecksIcon }
	] as const;

	let searching = $state(false);
</script>

<header class="flex h-16 items-center gap-1 border-b px-4 sm:gap-2">
	{#if searching}
		<SearchBar autofocus onnavigate={() => (searching = false)} />
		<Button
			variant="ghost"
			size="icon-lg"
			aria-label="Close search"
			onclick={() => (searching = false)}
		>
			<XIcon />
		</Button>
	{:else}
		<a href={resolve('/')} class="mr-auto w-32 shrink-0 md:w-44">
			<img src="/logo_full_dark.svg" alt="Feather Finder" class="dark:hidden" />
			<img src="/logo_full_white.svg" alt="Feather Finder" class="hidden dark:block" />
		</a>

		<nav class="flex gap-1" aria-label="Main">
			{#each links as { route, label, icon: Icon } (route)}
				<Button
					href={resolve(route)}
					variant={page.url.pathname.startsWith(route) ? 'secondary' : 'ghost'}
					size="lg"
					aria-label={label}
					aria-current={page.url.pathname === route ? 'page' : undefined}
				>
					<Icon />
					<span class="hidden sm:inline">{label}</span>
				</Button>
			{/each}
		</nav>

		<SearchBar class="hidden max-w-sm md:flex" />
		<Button
			class="md:hidden"
			variant="ghost"
			size="icon-lg"
			aria-label="Open search"
			onclick={() => (searching = true)}
		>
			<SearchIcon />
		</Button>
		<Button variant="ghost" size="icon-lg" aria-label="Toggle dark mode" onclick={toggleMode}>
			<SunIcon class="dark:hidden" />
			<MoonIcon class="hidden dark:block" />
		</Button>
	{/if}
</header>
