<script lang="ts">
	import { resolve } from '$app/paths';
	import AreaExplorer from '#lib/components/maps/AreaExplorer.svelte';
	import NewBirdsCheck, { type CheckedHotspots } from '#lib/components/NewBirdsCheck.svelte';
	import SEO from '#lib/components/SEO.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { Hotspot } from '#lib/models/ebird.js';
	import { lifeList } from '#lib/state/life-list.svelte.js';
	import {
		HOTSPOT_LEGEND,
		timeAgo,
		toHotspotPlaces,
		type HotspotPlace
	} from '#lib/utilities/places.js';

	let checked = $state.raw<CheckedHotspots>(new Map());
	let sorted = $state(false);

	const newCounts = $derived(
		new Map(
			lifeList.size
				? [...checked].map(([locId, birds]) => [
						locId,
						birds.filter((bird) => lifeList.isNew(bird)).length
					])
				: []
		)
	);

	/** Richest first, or the most new birds first and then what has not been checked. */
	function toPlaces(hotspots: Hotspot[]) {
		const places = toHotspotPlaces(hotspots);
		if (!sorted) return places;
		const rank = ({ id }: HotspotPlace) => newCounts.get(id) ?? -1;
		return places.sort((a, b) => rank(b) - rank(a));
	}
</script>

{#snippet stats(hotspot: Hotspot)}
	{const count = $derived(newCounts.get(hotspot.locId))}
	<p class="mt-1 text-xs text-muted-foreground">
		{(hotspot.numSpeciesAllTime ?? 0).toLocaleString('en-US')} species
		{#if hotspot.latestObsDt}· last visited {timeAgo(hotspot.latestObsDt)}{/if}
	</p>
	{#if count !== undefined}
		<Badge class="mt-2" variant={count ? 'default' : 'secondary'}>
			{count ? `${count} new for you` : 'Nothing new for you'}
		</Badge>
	{/if}
{/snippet}

<SEO
	title="Birding Hotspots"
	description="Find the best places to go birding near you, and see where the most birds are that would be new for your life list."
	map="located"
/>

<AreaExplorer
	title="Birding hotspots"
	endpoint={resolve('/api/ebird/hotspots')}
	{toPlaces}
	rawKey={(hotspot: Hotspot) => hotspot.locId}
	legend={HOTSPOT_LEGEND}
	defaultBack={30}
	filterLabel="Filter by name"
	emptyMessage="No hotspots were visited in this part of the map. Zoom out, move it, or try a longer period."
>
	{#snippet toolbar(listed)}
		{#if lifeList.size}
			<NewBirdsCheck places={listed} bind:checked bind:sorted />
		{:else if lifeList.loaded}
			<p class="text-sm text-muted-foreground">
				<a class="underline" href={resolve('/life-list')}>Add your life list</a> to find the hotspots
				with the most birds that are new for you.
			</p>
		{/if}
	{/snippet}
	{#snippet item(place)}
		{@render stats(place.hotspot)}
		<a
			class="mt-2 block w-fit text-sm text-highlight hover:underline"
			href={resolve('/hotspots/[locId]', { locId: place.id })}
		>
			See birds
		</a>
	{/snippet}
	{#snippet popup(place)}
		<h2 class="pr-5 text-sm font-semibold">{place.name}</h2>
		{@render stats(place.hotspot)}
		<div>
			<Button class="mt-3" size="sm" href={resolve('/hotspots/[locId]', { locId: place.id })}>
				See birds
			</Button>
		</div>
	{/snippet}
</AreaExplorer>
