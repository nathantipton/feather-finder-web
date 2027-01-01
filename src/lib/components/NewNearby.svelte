<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import type { Observation } from '#lib/models/ebird.js';
	import { fetchPlaces } from '#lib/places-api.js';
	import { lifeList } from '#lib/state/life-list.svelte.js';
	import { userLocation } from '#lib/state/user-location.svelte.js';
	import { timeAgo } from '#lib/utilities/places.js';
	import SparklesIcon from '@lucide/svelte/icons/sparkles';

	const LIMIT = 5;

	let observations = $state.raw<Observation[]>();
	/** Without a location or an answer there is nothing useful to say. */
	let unavailable = $state(false);

	const hasList = $derived(lifeList.size > 0);
	const birds = $derived(
		observations
			?.filter((observation) => lifeList.isNew(observation))
			.sort((a, b) => b.obsDt.localeCompare(a.obsDt))
	);

	async function load(signal: AbortSignal) {
		try {
			const position = await userLocation.locate();
			if (signal.aborted) return;
			if (!position) {
				unavailable = true;
				return;
			}
			observations = await fetchPlaces<Observation>(
				resolve('/api/ebird/observations'),
				position,
				{ scope: 'all' },
				signal
			);
		} catch (cause) {
			if (signal.aborted) return;
			console.error(cause);
			unavailable = true;
		}
	}

	// Only asks eBird when there is a list to compare with.
	$effect(() => {
		if (!hasList) return;
		const controller = new AbortController();
		void load(controller.signal);
		return () => controller.abort();
	});
</script>

{#if lifeList.loaded && !hasList}
	<p class="text-center text-sm text-muted-foreground">
		<a class="underline" href={resolve('/life-list')}>Add your life list</a> to see which birds nearby
		are new for you.
	</p>
{:else if hasList && !unavailable}
	<section class="flex flex-col gap-4" aria-labelledby="new-nearby" aria-busy={!birds}>
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 id="new-nearby" class="flex items-center gap-2 text-xl font-semibold">
				<SparklesIcon class="size-5 text-highlight" />New for you nearby
			</h2>
			<Button
				href="{resolve('/notable')}?scope=all"
				variant="outline"
				onclick={() => (lifeList.onlyNew = true)}
			>
				See all on the map
			</Button>
		</div>
		{#if !birds}
			<Skeleton class="h-40" />
		{:else if birds.length}
			<ul class="divide-y rounded-xl border bg-card">
				{#each birds.slice(0, LIMIT) as { speciesCode, comName, locName, obsDt } (speciesCode)}
					<li>
						<a
							class="block px-4 py-3 transition-colors hover:bg-accent"
							href={resolve('/species/[speciesCode]', { speciesCode })}
						>
							<span class="font-medium">{comName}</span>
							<span class="block text-sm wrap-break-word text-muted-foreground">
								{locName} · {timeAgo(obsDt)}
							</span>
						</a>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="text-sm text-muted-foreground">
				You have seen every bird that was reported within 15 miles in the last week. The map lets
				you look further away.
			</p>
		{/if}
	</section>
{/if}
