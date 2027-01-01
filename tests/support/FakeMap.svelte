<script lang="ts">
	import type { Place } from '#lib/utilities/places.js';
	import type { Snippet } from 'svelte';
	import { fakeMap } from './fake-map';

	interface Props {
		places?: Place[];
		selectedId?: string | null;
		popup?: Snippet<[Place]>;
		onmove?: typeof fakeMap.move;
	}

	let { places = [], selectedId = $bindable(null), popup, onmove }: Props = $props();

	const selected = $derived(places.find((place) => place.id === selectedId));

	$effect(() => {
		fakeMap.places = places;
		fakeMap.move = (view, byUser = true) => onmove?.(view, byUser);
	});

	export function fit(targets: Place[]) {
		fakeMap.fitted = targets.map((place) => place.id);
	}

	export function focus(place: Place) {
		fakeMap.focused = place.id;
		selectedId = place.id;
	}
</script>

{#if selected}<div data-testid="popup">{@render popup?.(selected)}</div>{/if}
