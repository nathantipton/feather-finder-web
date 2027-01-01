<script lang="ts">
	import { resolve } from '$app/paths';
	import AreaExplorer from '#lib/components/maps/AreaExplorer.svelte';
	import SEO from '#lib/components/SEO.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { HOTSPOT_LEGEND, timeAgo, toHotspotPlaces } from '#lib/utilities/places.js';
	import type { Hotspot } from '#lib/models/ebird.js';
</script>

{#snippet stats(hotspot: Hotspot)}
	<p class="mt-1 text-xs text-muted-foreground">
		{(hotspot.numSpeciesAllTime ?? 0).toLocaleString('en-US')} species
		{#if hotspot.latestObsDt}· last visited {timeAgo(hotspot.latestObsDt)}{/if}
	</p>
{/snippet}

<SEO title="Birding Hotspots" description="Find birding hotspots near you" />

<AreaExplorer
	title="Birding hotspots"
	endpoint={resolve('/api/ebird/hotspots')}
	toPlaces={toHotspotPlaces}
	rawKey={(hotspot: Hotspot) => hotspot.locId}
	legend={HOTSPOT_LEGEND}
	defaultBack={30}
	filterLabel="Filter by name"
	emptyMessage="No hotspots were visited in this part of the map. Zoom out, move it, or try a longer period."
>
	{#snippet item(place)}
		{@render stats(place.hotspot)}
		<a
			class="mt-2 inline-block text-sm text-primary hover:underline"
			href={resolve('/hotspots/[locId]', { locId: place.id })}
		>
			See birds
		</a>
	{/snippet}
	{#snippet popup(place)}
		<h2 class="pr-5 text-sm font-semibold">{place.name}</h2>
		{@render stats(place.hotspot)}
		<Button class="mt-3" size="sm" href={resolve('/hotspots/[locId]', { locId: place.id })}>
			See birds
		</Button>
	{/snippet}
</AreaExplorer>
