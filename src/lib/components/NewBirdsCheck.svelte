<script lang="ts" module>
	import type { Observation } from '#lib/models/ebird.js';

	type Bird = Pick<Observation, 'speciesCode' | 'sciName'>;

	/** Recent birds by hotspot, for the ones that have been checked. */
	export type CheckedHotspots = ReadonlyMap<string, Bird[]>;
</script>

<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Toggle } from '#lib/components/ui/toggle/index.js';
	import { HOTSPOT_BACK_DAYS, type HotspotPlace } from '#lib/utilities/places.js';
	import LoaderIcon from '@lucide/svelte/icons/loader-circle';
	import SparklesIcon from '@lucide/svelte/icons/sparkles';
	import { onDestroy } from 'svelte';

	interface Props {
		/** The hotspots in view. */
		places: HotspotPlace[];
		checked: CheckedHotspots;
		/** Whether the list starts with the most new birds. */
		sorted: boolean;
	}

	let { places, checked = $bindable(), sorted = $bindable() }: Props = $props();

	/** Every hotspot takes a request to eBird, so only the richest are checked without asking. */
	const BATCH_SIZE = 10;
	const PARALLEL_REQUESTS = 3;
	/** Long enough to skip the places that someone only passes on the map. */
	const SETTLE_MS = 1000;

	let checking = $state(false);
	let failures = $state(0);
	/** Hotspots that failed are only tried again when asked. */
	let failed = $state.raw<ReadonlySet<string>>(new Set());

	const richest = $derived(
		places.toSorted(
			(a, b) => (b.hotspot.numSpeciesAllTime ?? 0) - (a.hotspot.numSpeciesAllTime ?? 0)
		)
	);
	const unchecked = $derived(richest.filter(({ id }) => !checked.has(id)));
	const next = $derived(unchecked.slice(0, BATCH_SIZE).map(({ id }) => id));
	const automatic = $derived(
		richest
			.slice(0, BATCH_SIZE)
			.map(({ id }) => id)
			.filter((id) => !checked.has(id) && !failed.has(id))
	);

	const controller = new AbortController();
	onDestroy(() => controller.abort());

	async function check(locIds: string[]) {
		const queue = [...locIds];
		const found: [string, Bird[]][] = [];
		const missed: string[] = [];
		checking = true;
		failures = 0;

		async function work() {
			for (let locId = queue.shift(); locId; locId = queue.shift()) {
				try {
					const response = await fetch(resolve('/api/ebird/hotspots/[locId]/birds', { locId }), {
						signal: controller.signal
					});
					if (!response.ok) throw new Error(`Hotspot ${locId} responded ${response.status}`);
					found.push([locId, (await response.json()) as Bird[]]);
				} catch (cause) {
					if (controller.signal.aborted) return;
					console.error(cause);
					missed.push(locId);
				}
			}
		}
		await Promise.all(Array.from({ length: PARALLEL_REQUESTS }, work));
		if (controller.signal.aborted) return;

		// All at once, or a sorted list would keep changing its order.
		checked = new Map([...checked, ...found]);
		failed = new Set([...failed, ...missed]);
		failures = missed.length;
		checking = false;
	}

	$effect(() => {
		const locIds = automatic;
		if (checking || !locIds.length) return;
		const timer = setTimeout(() => void check(locIds), SETTLE_MS);
		return () => clearTimeout(timer);
	});
</script>

<div>
	<div class="flex flex-wrap gap-2">
		<Toggle class="flex-1" variant="outline" bind:pressed={sorted}>
			<SparklesIcon class={sorted ? 'text-highlight' : undefined} />Most new birds first
		</Toggle>
		<Button variant="outline" disabled={checking || !next.length} onclick={() => check(next)}>
			{#if checking}
				<LoaderIcon class="animate-spin" />Checking
			{:else}
				{next.length ? `Check ${next.length} more` : 'All checked'}
			{/if}
		</Button>
	</div>
	<p class="mt-1 text-xs text-muted-foreground" role="status">
		{#if failures}
			{failures === 1 ? '1 hotspot' : `${failures} hotspots`} couldn't be checked. Try again in a moment.
		{:else}
			Birds from the last {HOTSPOT_BACK_DAYS} days that are not on your life list.
		{/if}
	</p>
</div>
