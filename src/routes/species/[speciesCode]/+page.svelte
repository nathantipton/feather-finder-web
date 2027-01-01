<script lang="ts">
	import { resolve } from '$app/paths';
	import { trackSightingOpened } from '#lib/analytics.js';
	import AreaExplorer from '#lib/components/maps/AreaExplorer.svelte';
	import SEO from '#lib/components/SEO.svelte';
	import SightingList from '#lib/components/SightingList.svelte';
	import SightingPopup from '#lib/components/SightingPopup.svelte';
	import type { Observation } from '#lib/models/ebird.js';
	import { SIGHTING_LEGEND, groupByNewest } from '#lib/utilities/places.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const species = $derived(data.species);
</script>

<SEO title={species.comName} description="A map of recent {species.comName} sightings near you" />

{#key species.speciesCode}
	<AreaExplorer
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
		{#snippet item(place)}<SightingList sightings={place.sightings} />{/snippet}
		{#snippet popup(place)}<SightingPopup {place} />{/snippet}
	</AreaExplorer>
{/key}
