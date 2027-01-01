<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { timeAgo, type SightingPlace } from '#lib/utilities/places.js';
	import ShareIcon from '@lucide/svelte/icons/share-2';
	import SightingList from './SightingList.svelte';

	let { place }: { place: SightingPlace } = $props();

	/** The popup is reused for other places, where nothing has been copied yet. */
	let copiedId = $state<string>();

	async function share() {
		const names = place.sightings.slice(0, 3).map((s) => s.observation.comName);
		const title = `Spotted: ${names.join(', ')}`;
		const text = `${names.join(', ')} at ${place.name}, ${timeAgo(place.latest)}.`;
		const url = window.location.href;
		try {
			if ('share' in navigator) {
				await navigator.share({ title, text, url });
			} else {
				await (navigator as Navigator).clipboard.writeText(`${text} ${url}`);
				copiedId = place.id;
			}
		} catch (cause) {
			// Closing the share sheet is not a failure.
			if ((cause as Error).name !== 'AbortError') console.error(cause);
		}
	}
</script>

<div class="flex max-h-72 flex-col overflow-y-auto">
	<h2 class="pr-5 text-sm font-semibold wrap-break-word">{place.name}</h2>
	{#key place.id}<SightingList sightings={place.sightings} limit={3} />{/key}
	<Button class="mt-3 self-start" size="sm" variant="outline" onclick={share}>
		<ShareIcon />{copiedId === place.id ? 'Copied' : 'Share'}
	</Button>
</div>
