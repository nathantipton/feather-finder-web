<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import AreaExplorer from '#lib/components/maps/AreaExplorer.svelte';
	import BirdPlaces from '#lib/components/BirdPlaces.svelte';
	import SEO from '#lib/components/SEO.svelte';
	import SightingPopup from '#lib/components/SightingPopup.svelte';
	import { Toggle } from '#lib/components/ui/toggle/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import type { Observation } from '#lib/models/ebird.js';
	import { lifeList } from '#lib/state/life-list.svelte.js';
	import { SIGHTING_LEGEND, groupByBird, groupByNewest } from '#lib/utilities/places.js';
	import SparklesIcon from '@lucide/svelte/icons/sparkles';

	let scope = $state(page.url.searchParams.get('scope') === 'all' ? 'all' : 'notable');

	const onlyNew = $derived(lifeList.onlyNew && lifeList.size > 0);

	function toPlaces(observations: Observation[]) {
		return groupByNewest(onlyNew ? observations.filter((o) => lifeList.isNew(o)) : observations);
	}
</script>

<SEO
	title="Nearby Sightings"
	description="See which rare and recent birds were reported near you, and which of them would be new for your life list."
	map="located"
/>

<AreaExplorer
	title="Nearby sightings"
	endpoint={resolve('/api/ebird/observations')}
	params={{ scope }}
	{toPlaces}
	rawKey={(o: Observation) => `${o.subId}-${o.speciesCode}`}
	coverage={scope === 'all' ? 'latest' : 'everything'}
	toGroups={groupByBird}
	noun={['bird', 'birds']}
	legend={SIGHTING_LEGEND}
	defaultBack={7}
	filterLabel="Filter by bird or place"
	emptyMessage={onlyNew
		? 'Nothing new for you in this part of the map. Zoom out, move it, or try a longer period.'
		: 'No sightings in this part of the map. Zoom out, move it, or try a longer period.'}
>
	{#snippet toolbar()}
		<ToggleGroup.Root
			type="single"
			variant="outline"
			class="w-full"
			aria-label="Which birds to show"
			bind:value={
				() => scope,
				// Clicking the active option would clear it, and one has to stay selected.
				(value: string) => (scope = value || scope)
			}
		>
			<ToggleGroup.Item class="flex-1" value="notable">Rare birds</ToggleGroup.Item>
			<ToggleGroup.Item class="flex-1" value="all">All birds</ToggleGroup.Item>
		</ToggleGroup.Root>
		{#if lifeList.size}
			<Toggle variant="outline" bind:pressed={lifeList.onlyNew}>
				<SparklesIcon class={lifeList.onlyNew ? 'text-highlight' : undefined} />New for me
			</Toggle>
		{:else if lifeList.loaded}
			<p class="text-sm text-muted-foreground">
				<a class="underline" href={resolve('/life-list')}>Add your life list</a> to see only birds that
				are new for you.
			</p>
		{/if}
	{/snippet}
	{#snippet groupItem(bird, onselect)}<BirdPlaces {bird} {onselect} />{/snippet}
	{#snippet popup(place)}<SightingPopup {place} />{/snippet}
</AreaExplorer>
