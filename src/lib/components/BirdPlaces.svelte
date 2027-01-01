<script lang="ts">
	import { resolve } from '$app/paths';
	import { timeAgo, type PlaceGroup, type SightingPlace } from '#lib/utilities/places.js';

	interface Props {
		bird: PlaceGroup<SightingPlace>;
		onselect: (place: SightingPlace) => void;
	}

	let { bird, onselect }: Props = $props();

	const LIMIT = 3;
	let expanded = $state(false);

	const rows = $derived(
		bird.places.flatMap((place) => {
			const sighting = place.sightings.find((s) => s.observation.speciesCode === bird.id);
			return sighting ? [{ place, ...sighting }] : [];
		})
	);
	const visible = $derived(expanded ? rows : rows.slice(0, LIMIT));
</script>

<ul class="mt-2 flex flex-col gap-1.5 text-sm">
	{#each visible as { place, observation, reports } (place.id)}
		<li>
			<button
				class="block w-full text-left wrap-break-word hover:underline"
				onclick={() => onselect(place)}
			>
				{place.name}
			</button>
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
<div class="mt-2 flex justify-between gap-4 text-xs font-medium">
	<a
		class="text-highlight hover:underline"
		href={resolve('/species/[speciesCode]', { speciesCode: bird.id })}
	>
		About this bird
	</a>
	{#if rows.length > LIMIT}
		<button
			class="text-muted-foreground hover:underline"
			aria-expanded={expanded}
			onclick={() => (expanded = !expanded)}
		>
			{expanded ? 'Show less' : `+${rows.length - LIMIT} more places`}
		</button>
	{/if}
</div>
