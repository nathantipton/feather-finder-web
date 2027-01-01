<script lang="ts">
	import { resolve } from '$app/paths';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import VisitList from '#lib/components/VisitList.svelte';
	import { DEFAULT_VIEW } from '#lib/places-api.js';
	import { loadPastSightings } from '#lib/state/past-sightings.js';
	import { groupVisits, type PastSighting, type VisitedPlace } from '#lib/utilities/life-list.js';
	import dayjs from 'dayjs';
	import { onMount, type Snippet } from 'svelte';
	import MarkerDot from './MarkerDot.svelte';
	import PlacesMap from './PlacesMap.svelte';

	interface Props {
		title: string;
		speciesCode: string;
		subtitle?: Snippet;
		toolbar?: Snippet;
	}

	let { title, speciesCode, subtitle, toolbar }: Props = $props();

	let sightings = $state.raw<PastSighting[]>();
	let failed = $state(false);
	let selectedId = $state<string | null>(null);
	let map = $state<PlacesMap<VisitedPlace>>();

	const places = $derived(groupVisits(sightings ?? []));
	const checklists = $derived(new Set(sightings?.map(({ subId }) => subId)).size);
	const first = $derived(
		sightings?.reduce((min, { date }) => (date < min ? date : min), sightings[0]?.date)
	);
	const count = (amount: number, noun: string) => `${amount} ${noun}${amount === 1 ? '' : 's'}`;

	onMount(async () => {
		try {
			sightings = await loadPastSightings(speciesCode);
		} catch (cause) {
			console.error('Could not read past sightings', cause);
			failed = true;
		}
	});

	$effect(() => map?.fit(places));
</script>

<div class="flex w-full flex-col md:h-[calc(100svh-4rem)] md:flex-row">
	{#if !sightings || places.length}
		<div class="relative h-[50svh] shrink-0 md:order-2 md:h-auto md:flex-1">
			{#if places.length}
				<PlacesMap bind:this={map} bind:selectedId {places} view={DEFAULT_VIEW}>
					{#snippet popup(place)}
						<div class="max-h-72 overflow-y-auto">
							<h2 class="pr-5 text-sm font-semibold wrap-break-word">{place.name}</h2>
							{#key place.id}
								<VisitList visits={place.visits} comName={title} limit={3} />
							{/key}
						</div>
					{/snippet}
				</PlacesMap>
			{:else if !failed}
				<Skeleton class="size-full rounded-none" />
			{/if}
		</div>
	{/if}

	<section class="flex flex-col md:w-96 md:border-r" aria-label={title}>
		<div class="flex flex-col gap-3 border-b p-4">
			<div>
				<h1 class="text-xl font-semibold">{title}</h1>
				{@render subtitle?.()}
			</div>
			{@render toolbar?.()}
		</div>

		<div class="flex-1 overflow-y-auto p-2">
			{#if failed}
				<Alert.Root variant="destructive">
					<Alert.Title>We couldn't read your sightings from this browser</Alert.Title>
				</Alert.Root>
			{:else if sightings && !places.length}
				<p class="p-4 text-center text-sm text-muted-foreground">
					To see when and where you saw this bird,
					<a class="underline" href={resolve('/life-list')}>import your eBird data</a>.
				</p>
			{:else if sightings}
				<p class="px-2 pb-2 text-xs text-muted-foreground" role="status">
					On {count(checklists, 'checklist')} at {count(places.length, 'place')}, first on
					{dayjs(first).format('MMM D, YYYY')}
				</p>
				<ul class="flex flex-col gap-2">
					{#each places as place (place.id)}
						<li
							class={[
								'rounded-lg border p-3',
								place.id === selectedId && 'border-highlight bg-accent'
							]}
						>
							<button
								class="flex w-full items-start gap-2 text-left text-sm font-medium hover:underline"
								title="Show on map"
								onclick={() => map?.focus(place)}
							>
								<MarkerDot tone={place.tone} class="mt-1" />
								<span class="min-w-0 wrap-break-word">{place.name}</span>
							</button>
							<VisitList visits={place.visits} comName={title} />
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	</section>
</div>
