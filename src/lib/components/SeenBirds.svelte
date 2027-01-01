<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { lifeList } from '#lib/state/life-list.svelte.js';
	import { getCommonName, groupVisits, type PastSighting } from '#lib/utilities/life-list.js';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import dayjs from 'dayjs';
	import VisitList from './VisitList.svelte';

	interface Props {
		sightings: PastSighting[];
		/** How many birds to show before the rest are folded away. */
		limit?: number;
	}

	let { sightings, limit = 10 }: Props = $props();

	let query = $state('');
	let expanded = $state(false);

	const sightingsByBird = $derived(Map.groupBy(sightings, ({ speciesCode }) => speciesCode));
	const birds = $derived(
		[...lifeList.species]
			.map(([code, sciName]) => {
				const visits = sightingsByBird.get(code) ?? [];
				const reported = visits[0] && getCommonName(visits[0].comName);
				const name = lifeList.comNames.get(code) ?? reported ?? sciName;
				const last = visits.reduce((max, { date }) => (date > max ? date : max), '');
				return { code, name, visits, last, searchText: `${name} ${sciName}`.toLowerCase() };
			})
			.sort((a, b) => a.name.localeCompare(b.name))
	);
	const found = $derived(
		birds.filter(({ searchText }) => searchText.includes(query.trim().toLowerCase()))
	);
	const visible = $derived(expanded ? found : found.slice(0, limit));
</script>

<div class="flex flex-col gap-3">
	{#if birds.length > limit}
		<Input
			type="search"
			bind:value={query}
			placeholder="Find a bird on your list"
			aria-label="Find a bird on your list"
		/>
	{/if}
	<ul class="divide-y">
		{#each visible as { code, name, visits, last } (code)}
			<li>
				<details class="group">
					<summary
						class="flex cursor-pointer list-none items-center gap-2 py-2 text-sm [&::-webkit-details-marker]:hidden"
					>
						<ChevronDownIcon
							class="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
						/>
						<span class="mr-auto font-medium">{name}</span>
						{#if last}
							<span class="shrink-0 text-xs text-muted-foreground">
								{dayjs(last).format('MMM D, YYYY')}
							</span>
						{/if}
					</summary>
					<div class="flex flex-col gap-3 pb-4 pl-6 text-sm">
						{#each groupVisits(visits) as place (place.id)}
							<div>
								<p class="wrap-break-word">{place.name}</p>
								<VisitList visits={place.visits} comName={name} limit={3} />
							</div>
						{:else}
							<p class="text-muted-foreground">You marked this bird as seen.</p>
						{/each}
						<a class="underline" href={resolve('/species/[speciesCode]', { speciesCode: code })}>
							Recent sightings near you
						</a>
					</div>
				</details>
			</li>
		{:else}
			<li class="py-2 text-sm text-muted-foreground">No bird on your list matches that.</li>
		{/each}
	</ul>
	{#if found.length > limit}
		<Button variant="outline" onclick={() => (expanded = !expanded)}>
			{expanded ? 'Show less' : `Show all ${found.length}`}
		</Button>
	{/if}
</div>
