<script lang="ts">
	import { Toggle } from '#lib/components/ui/toggle/index.js';
	import type { SpeciesTaxonomy } from '#lib/models/ebird.js';
	import { lifeList } from '#lib/state/life-list.svelte.js';
	import { getCommonName, getSpeciesName } from '#lib/utilities/life-list.js';
	import CircleIcon from '@lucide/svelte/icons/circle';
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';

	let { species }: { species: SpeciesTaxonomy } = $props();

	const name = $derived(getSpeciesName(species.sciName));
	// Subspecies count as their species.
	const code = $derived(species.reportAs ?? species.speciesCode);
	const bird = $derived({ speciesCode: code, sciName: species.sciName });
	const seen = $derived(lifeList.has(bird));
</script>

{#if name}
	<div>
		<Toggle
			variant="outline"
			disabled={!lifeList.loaded}
			bind:pressed={
				() => seen,
				(pressed) => {
					if (pressed) lifeList.add([[code, name]], [[code, getCommonName(species.comName)]]);
					else lifeList.remove(bird);
				}
			}
		>
			{#if seen}<CircleCheckIcon class="text-highlight" />{:else}<CircleIcon />{/if}
			Seen it
		</Toggle>
		{#if !lifeList.saved}
			<p class="mt-1 text-xs text-destructive" role="alert">
				Your browser didn't let us save this, so it will be gone when you leave.
			</p>
		{/if}
	</div>
{/if}
