<script lang="ts">
	import { resolve } from '$app/paths';
	import { trackSightingOpened } from '#lib/analytics.js';
	import AreaExplorer from '#lib/components/maps/AreaExplorer.svelte';
	import SeenToggle from '#lib/components/SeenToggle.svelte';
	import PastSightings from '#lib/components/maps/PastSightings.svelte';
	import SEO from '#lib/components/SEO.svelte';
	import SightingList from '#lib/components/SightingList.svelte';
	import SightingPopup from '#lib/components/SightingPopup.svelte';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import type { Observation } from '#lib/models/ebird.js';
	import { lifeList } from '#lib/state/life-list.svelte.js';
	import { SIGHTING_LEGEND, groupByNewest } from '#lib/utilities/places.js';
	import { tick } from 'svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const species = $derived(data.species);
	// Subspecies count as their species.
	const speciesCode = $derived(species.reportAs ?? species.speciesCode);
	const seen = $derived(lifeList.has({ speciesCode, sciName: species.sciName }));

	const tabs = [
		{ value: 'nearby', label: 'Near you' },
		{ value: 'past', label: 'Your sightings' }
	];
	let tab = $state('nearby');

	async function selectTab(value: string) {
		// Clicking the active option would clear it, and one has to stay selected.
		if (!value) return;
		tab = value;
		// The buttons are replaced together with the map, so the focus has to be put back.
		await tick();
		document.getElementById(`sightings-${value}`)?.focus();
	}
</script>

<SEO
	title={species.comName}
	description="See where {species.comName} was reported in the last 30 days, on a map of eBird sightings that starts near you."
	map="always"
/>

{#snippet subtitle()}
	<p class="text-sm text-muted-foreground">
		<em>{species.sciName}</em> · {species.familyComName} ·
		<a
			class="underline"
			href="https://ebird.org/species/{species.speciesCode}"
			target="_blank"
			rel="noreferrer"
		>
			eBird profile
		</a>
	</p>
{/snippet}

{#snippet toolbar()}
	<SeenToggle {species} />
	{#if seen}
		<ToggleGroup.Root
			type="single"
			variant="outline"
			class="w-full"
			aria-label="Which sightings to show"
			bind:value={() => tab, selectTab}
		>
			{#each tabs as { value, label } (value)}
				<ToggleGroup.Item class="flex-1" id="sightings-{value}" {value}>{label}</ToggleGroup.Item>
			{/each}
		</ToggleGroup.Root>
	{/if}
{/snippet}

{#key species.speciesCode}
	{#if seen && tab === 'past'}
		<PastSightings title={species.comName} {speciesCode} {subtitle} {toolbar} />
	{:else}
		<AreaExplorer
			{subtitle}
			{toolbar}
			title={species.comName}
			endpoint={resolve('/api/ebird/observations/[speciesCode]', {
				speciesCode: species.speciesCode
			})}
			toPlaces={groupByNewest}
			rawKey={(o: Observation) => `${o.subId}-${o.speciesCode}`}
			legend={SIGHTING_LEGEND}
			defaultBack={30}
			coverage="nearest"
			heatmap
			onopen={() => trackSightingOpened(species.speciesCode)}
			filterLabel="Filter by place"
			emptyMessage="No sightings in this part of the map. Zoom out, move it, or try a longer period."
		>
			{#snippet item(place)}<SightingList sightings={place.sightings} />{/snippet}
			{#snippet popup(place)}<SightingPopup {place} />{/snippet}
		</AreaExplorer>
	{/if}
{/key}
