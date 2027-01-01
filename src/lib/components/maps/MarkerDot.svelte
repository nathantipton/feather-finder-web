<script lang="ts">
	import type { MarkerTone } from '#lib/utilities/places.js';

	let { tone, class: className }: { tone: MarkerTone; class?: string } = $props();

	const outline = $derived(tone === 'recent' ? '--marker-recent-outline' : '--marker-outline');
</script>

<span
	class={['size-2.5 shrink-0 rounded-full border', className]}
	style:background="var(--marker-{tone})"
	style:border-color="var({outline})"
></span>
