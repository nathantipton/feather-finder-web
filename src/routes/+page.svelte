<script lang="ts">
	import { resolve } from '$app/paths';
	import PlacesMap, { type MapView } from '#lib/components/maps/PlacesMap.svelte';
	import NewNearby from '#lib/components/NewNearby.svelte';
	import SearchBar from '#lib/components/SearchBar.svelte';
	import SEO from '#lib/components/SEO.svelte';
	import { badgeVariants } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import type { Observation } from '#lib/models/ebird.js';
	import { DEFAULT_VIEW, LOCAL_ZOOM, fetchPlaces } from '#lib/places-api.js';
	import { userLocation } from '#lib/state/user-location.svelte.js';
	import { groupObservations, type SightingPlace } from '#lib/utilities/places.js';
	import BinocularsIcon from '@lucide/svelte/icons/binoculars';
	import MapPinIcon from '@lucide/svelte/icons/map-pin';
	import TrendingUpIcon from '@lucide/svelte/icons/trending-up';
	import { onMount } from 'svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const popularBirds = [
		{ comName: 'Northern Cardinal', speciesCode: 'norcar' },
		{ comName: 'American Robin', speciesCode: 'amerob' },
		{ comName: 'Mourning Dove', speciesCode: 'moudov' },
		{ comName: 'Blue Jay', speciesCode: 'blujay' },
		{ comName: 'Bald Eagle', speciesCode: 'baleag' }
	];

	const sections = [
		{
			route: '/notable',
			title: 'Nearby sightings',
			description: 'Rare birds and everything else reported around you lately.',
			icon: BinocularsIcon
		},
		{
			route: '/hotspots',
			title: 'Birding hotspots',
			description: 'Find a good spot to visit and see what has been seen there.',
			icon: MapPinIcon
		}
	] as const;

	const isTrending = $derived(data.trending.length > 0);
	const birds = $derived(isTrending ? data.trending : popularBirds);

	let view = $state.raw<MapView>();
	let places = $state.raw<SightingPlace[]>([]);

	onMount(async () => {
		const position = await userLocation.locate();
		view = position ? { ...position, zoom: LOCAL_ZOOM } : DEFAULT_VIEW;
		try {
			places = groupObservations(
				await fetchPlaces<Observation>(resolve('/api/ebird/observations'), view, {})
			);
		} catch (cause) {
			// The map is only a preview here, so it can do without the sightings.
			console.error(cause);
		}
	});
</script>

<SEO title="Discover Birds Nearby" />

<div class="flex w-full flex-col">
	<div class="relative h-96">
		{#if view}
			<PlacesMap {places} {view} interactive={false} />
		{:else}
			<Skeleton class="size-full rounded-none" />
		{/if}
		<Button href={resolve('/notable')} class="absolute top-4 right-4 shadow-lg" size="lg">
			Explore the map
		</Button>
	</div>

	<div class="z-10 mx-auto -mt-8 w-full max-w-2xl px-4">
		<div class="rounded-xl border bg-card p-4 shadow-lg"><SearchBar /></div>
	</div>

	<div class="mx-auto flex w-full max-w-4xl flex-col gap-10 px-4 py-10">
		<NewNearby />

		<section class="grid gap-4 sm:grid-cols-2">
			{#each sections as { route, title, description, icon: Icon } (route)}
				<a href={resolve(route)} class="group">
					<Card.Root class="h-full transition-colors group-hover:bg-accent">
						<Card.Header>
							<Card.Title class="flex items-center gap-2">
								<Icon class="size-5 text-highlight" />{title}
							</Card.Title>
							<Card.Description>{description}</Card.Description>
						</Card.Header>
					</Card.Root>
				</a>
			{/each}
		</section>

		<section class="flex flex-col items-center gap-4">
			<h2 class="flex items-center gap-2 text-xl font-semibold">
				{#if isTrending}<TrendingUpIcon class="size-5 text-highlight" />{/if}
				{isTrending ? 'Trending searches' : 'Popular birds'}
			</h2>
			<div class="flex flex-wrap justify-center gap-2">
				{#each birds as { comName, speciesCode } (speciesCode)}
					<a
						href={resolve('/species/[speciesCode]', { speciesCode })}
						class={badgeVariants({ variant: 'outline', class: 'h-8 px-4 text-sm' })}
					>
						{comName}
					</a>
				{/each}
			</div>
		</section>
	</div>
</div>
