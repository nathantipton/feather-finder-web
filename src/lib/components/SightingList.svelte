<script lang="ts">
	import { resolve } from '$app/paths';
	import { timeAgo, type Sighting } from '#lib/utilities/places.js';

	interface Props {
		sightings: Sighting[];
		/** How many species to show before the rest are folded away. */
		limit?: number;
	}

	let { sightings, limit = 5 }: Props = $props();
	let expanded = $state(false);

	const visible = $derived(expanded ? sightings : sightings.slice(0, limit));
</script>

<ul class="mt-2 flex flex-col gap-1.5 text-sm">
	{#each visible as { observation, reports } (observation.speciesCode)}
		<li>
			<a
				class="text-highlight hover:underline"
				href={resolve('/species/[speciesCode]', { speciesCode: observation.speciesCode })}
			>
				{observation.comName}
			</a>
			<span class="block text-xs text-muted-foreground">
				{observation.howMany === undefined ? 'Present' : `${observation.howMany} seen`} ·
				<a
					class="hover:underline"
					href="https://ebird.org/checklist/{observation.subId}"
					target="_blank"
					rel="noreferrer"
				>
					{timeAgo(observation.obsDt)}
				</a>
				{#if reports > 1}· {reports} reports{/if}
				{#if !observation.obsValid}· unconfirmed{/if}
			</span>
		</li>
	{/each}
</ul>
{#if sightings.length > limit}
	<button
		class="mt-2 text-xs font-medium text-muted-foreground hover:underline"
		onclick={() => (expanded = !expanded)}
	>
		{expanded ? 'Show less' : `+${sightings.length - limit} more`}
	</button>
{/if}
