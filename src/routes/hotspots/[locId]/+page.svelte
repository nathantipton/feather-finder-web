<script lang="ts">
	import { resolve } from '$app/paths';
	import SEO from '#lib/components/SEO.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { lifeList } from '#lib/state/life-list.svelte.js';
	import { timeAgo } from '#lib/utilities/places.js';
	import NavigationIcon from '@lucide/svelte/icons/navigation';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const { hotspot, observations, checklists } = $derived(data);

	let filter = $state('');
	const newCodes = $derived(
		new Set(
			lifeList.size ? observations.filter((o) => lifeList.isNew(o)).map((o) => o.speciesCode) : []
		)
	);
	/** Birds that are new for the visitor come first. Otherwise the order stays the same. */
	const birds = $derived(
		observations
			.filter((o) => o.comName.toLowerCase().includes(filter.trim().toLowerCase()))
			.sort((a, b) => +newCodes.has(b.speciesCode) - +newCodes.has(a.speciesCode))
	);

	const stats = $derived([
		{ label: 'Species all time', value: data.totalSpecies },
		{ label: `Species in the last ${data.backDays} days`, value: observations.length }
	]);
</script>

<SEO
	title={hotspot.name}
	description="Birds seen in the last {data.backDays} days at {hotspot.name}, {hotspot.region}, and which of them would be new for your life list."
	map="always"
/>

<div class="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 py-8">
	<div class="flex flex-wrap items-start justify-between gap-4">
		<div>
			<h1 class="text-2xl font-semibold">{hotspot.name}</h1>
			<p class="text-muted-foreground">{hotspot.region}</p>
		</div>
		<div class="flex gap-2">
			<Button
				href="https://www.google.com/maps/dir/?api=1&destination={hotspot.lat},{hotspot.lng}"
				target="_blank"
				rel="noreferrer"
			>
				<NavigationIcon />Directions
			</Button>
			<Button
				variant="outline"
				href="https://ebird.org/hotspot/{hotspot.locId}"
				target="_blank"
				rel="noreferrer"
			>
				View on eBird
			</Button>
		</div>
	</div>

	<dl class="grid grid-cols-2 gap-4">
		{#each stats as { label, value } (label)}
			<Card.Root>
				<Card.Content class="flex flex-col-reverse">
					<dt class="text-sm text-muted-foreground">{label}</dt>
					<dd class="text-3xl font-semibold">{value}</dd>
				</Card.Content>
			</Card.Root>
		{/each}
	</dl>

	<div class="grid items-start gap-6 md:grid-cols-3">
		<section class="md:col-span-2">
			<div class="mb-2 flex items-center justify-between gap-4">
				<h2 class="text-lg font-semibold">Seen recently</h2>
				<Input
					class="max-w-56"
					type="search"
					bind:value={filter}
					placeholder="Filter birds"
					aria-label="Filter birds"
				/>
			</div>
			{#if lifeList.loaded && observations.length}
				<p class="mb-2 text-sm text-muted-foreground">
					{#if !lifeList.size}
						<a class="underline" href={resolve('/life-list')}>Add your life list</a> to see which of these
						are new for you.
					{:else if newCodes.size}
						<strong class="text-foreground">
							{newCodes.size}
							{newCodes.size === 1 ? 'bird' : 'birds'} here would be new for you
						</strong>
					{:else}
						You have seen every bird on this list.
					{/if}
				</p>
			{/if}
			<ul class="divide-y rounded-lg border">
				{#each birds as bird (bird.speciesCode)}
					<li class="flex items-baseline justify-between gap-4 px-4 py-2">
						<span class="flex flex-wrap items-baseline gap-x-2">
							<a
								class="text-highlight hover:underline"
								href={resolve('/species/[speciesCode]', { speciesCode: bird.speciesCode })}
							>
								{bird.comName}
							</a>
							{#if newCodes.has(bird.speciesCode)}<Badge variant="secondary">
									New for you
								</Badge>{/if}
						</span>
						<span class="shrink-0 text-sm text-muted-foreground">
							{bird.howMany === undefined ? '' : `${bird.howMany} · `}{timeAgo(bird.obsDt)}
						</span>
					</li>
				{:else}
					<li class="p-4 text-sm text-muted-foreground">
						{observations.length
							? 'No birds match your filter.'
							: `No birds reported in the last ${data.backDays} days.`}
					</li>
				{/each}
			</ul>
		</section>

		<section>
			<h2 class="mb-2 text-lg font-semibold">Latest checklists</h2>
			<ul class="divide-y rounded-lg border">
				{#each checklists as { subId, numSpecies, isoObsDate } (subId)}
					<li class="px-4 py-2 text-sm">
						<a
							class="text-highlight hover:underline"
							href="https://ebird.org/checklist/{subId}"
							target="_blank"
							rel="noreferrer"
						>
							{numSpecies} species
						</a>
						<span class="block text-xs text-muted-foreground">{timeAgo(isoObsDate)}</span>
					</li>
				{:else}
					<li class="p-4 text-sm text-muted-foreground">No checklists yet.</li>
				{/each}
			</ul>
		</section>
	</div>
</div>
