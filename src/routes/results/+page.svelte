<script lang="ts">
	import { resolve } from '$app/paths';
	import { trackSpeciesSelected } from '#lib/analytics.js';
	import SEO from '#lib/components/SEO.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const results = $derived(data.results);
</script>

<SEO title={`Results for "${data.query}"`} />

<div class="mx-auto w-full max-w-7xl p-4">
	<div class="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b pb-4">
		<h1 class="text-xl font-semibold">Results for "{data.query}"</h1>
		<p class="text-sm text-muted-foreground">Found {results.nbHits} species</p>
	</div>
	<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
		{#each results.hits as { objectID, speciesCode, comName, familyComName, sciName }, index (objectID)}
			<a
				href={resolve('/species/[speciesCode]', { speciesCode })}
				class="group"
				onclick={() => trackSpeciesSelected(speciesCode, index + 1, results.queryID, 'Page')}
			>
				<Card.Root class="h-full transition-colors group-hover:bg-accent">
					<Card.Header>
						<Card.Title>{comName}</Card.Title>
						<Card.Description>{familyComName}<br /><em>{sciName}</em></Card.Description>
					</Card.Header>
				</Card.Root>
			</a>
		{/each}
	</div>
</div>
