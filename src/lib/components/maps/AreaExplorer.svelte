<script lang="ts" generics="Raw, T extends Place">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { DEFAULT_VIEW, LOCAL_ZOOM, fetchPlaces } from '#lib/places-api.js';
	import { userLocation } from '#lib/state/user-location.svelte.js';
	import { NEAREST_LIMIT, parseAreaQuery, type Coordinates } from '#lib/utilities/area.js';
	import {
		distanceKm,
		findGap,
		getBounds,
		getSearchRadius,
		isInBounds,
		type LoadedArea,
		type MapBounds
	} from '#lib/utilities/coverage.js';
	import {
		filterGroups,
		type LegendEntry,
		type MarkerTone,
		type Place,
		type PlaceGroup
	} from '#lib/utilities/places.js';
	import LoaderIcon from '@lucide/svelte/icons/loader-circle';
	import LocateIcon from '@lucide/svelte/icons/locate-fixed';
	import { onMount, untrack, type Snippet } from 'svelte';
	import MarkerDot from './MarkerDot.svelte';
	import PlacesMap, { HEATMAP_MAX_ZOOM, type MapView } from './PlacesMap.svelte';

	interface Props {
		title: string;
		/** API path that returns what was found around a point. */
		endpoint: string;
		/** Extra query parameters for the endpoint. */
		params?: Record<string, string>;
		/** Can depend on state, such as a filter. What was loaded then goes through it again. */
		toPlaces: (raw: Raw[]) => T[];
		/** Identifies a result, as searches next to each other return some of the same ones. */
		rawKey: (raw: Raw) => string;
		legend: LegendEntry[];
		defaultBack: number;
		/**
		 * What a search returns:
		 * - `everything` within its radius.
		 * - `latest`, one result per species within its radius, so smaller searches find more.
		 * - `nearest` results up to a maximum, however far away.
		 */
		coverage?: 'everything' | 'latest' | 'nearest';
		/** Show density instead of clusters when zoomed out. */
		heatmap?: boolean;
		filterLabel: string;
		emptyMessage: string;
		subtitle?: Snippet;
		/** Gets the places in view that match the filter, in the order of the list. */
		toolbar?: Snippet<[T[]]>;
		/** Details of a place in the list. */
		item?: Snippet<[T]>;
		/** Lists groups of places instead of single places. Needs `groupItem`. */
		toGroups?: (places: T[]) => PlaceGroup<T>[];
		groupItem?: Snippet<[PlaceGroup<T>, (place: T) => void]>;
		/** What the list entries are called, singular and plural. */
		noun?: [string, string];
		popup: Snippet<[T]>;
		/** Called when a place is opened, from the list or on the map. */
		onopen?: () => void;
	}

	let {
		title,
		endpoint,
		params = {},
		toPlaces,
		legend,
		defaultBack,
		rawKey,
		coverage = 'everything',
		heatmap = false,
		filterLabel,
		emptyMessage,
		subtitle,
		toolbar,
		item,
		toGroups,
		groupItem,
		noun = ['place', 'places'],
		popup,
		onopen
	}: Props = $props();

	const noticeClass =
		'flex items-center gap-2 rounded-lg border bg-background/90 px-3 py-1.5 text-sm whitespace-nowrap shadow-lg';
	const PAGE_SIZE = 50;
	const BACK_OPTIONS = [1, 3, 7, 14, 30];
	/** How many searches to spend on one view. Beyond this, zooming in is the better option. */
	const MAX_SEARCHES = 8;
	const PARALLEL_SEARCHES = 4;
	const MOVE_DELAY_MS = 250;
	const pickOption = (options: number[], value: number | undefined, fallback: number) =>
		String(value && options.includes(value) ? value : fallback);

	// The URL is only read once. From then on it follows the state, not the other way around.
	const initial = untrack(() => parseAreaQuery(page.url.searchParams));
	const initialBack = untrack(() =>
		page.url.searchParams.has('back') ? initial?.back : defaultBack
	);

	let back = $state(untrack(() => pickOption(BACK_OPTIONS, initialBack, defaultBack)));
	let view = $state.raw<MapView>();
	/**
	 * The view that the list and the searches follow. It stays put when the map moves by itself,
	 * or choosing something from the list would empty the rest of the list.
	 */
	let browsed = $state.raw<MapView>();
	let width = $state(0);
	let height = $state(0);
	let moved = $state(false);
	let located = $state(true);

	let loaded = $state.raw<Raw[]>([]);
	const places = $derived(toPlaces(loaded));
	let status = $state<'loading' | 'ready' | 'error'>('loading');
	let attempt = $state(0);
	let loading = $state(false);
	/** Whether the last search failed after others had succeeded. */
	let interrupted = $state(false);
	/** Whether the view is too large to load all of it. */
	let incomplete = $state(false);

	let filter = $state('');
	let limit = $state(PAGE_SIZE);
	let selectedId = $state<string | null>(null);
	let map = $state<PlacesMap<T>>();

	/** The group that the map is narrowed down to. */
	let activeId = $state<string | null>(null);

	const term = $derived(filter.trim().toLowerCase());
	const bounds = $derived(
		browsed && width && height ? getBounds(browsed, browsed.zoom, width, height) : undefined
	);

	function toFilteredGroups(source: T[]) {
		const all = toGroups?.(source) ?? [];
		return term ? filterGroups(all, term) : all;
	}

	const active = $derived(
		activeId === null ? undefined : toFilteredGroups(places).find(({ id }) => id === activeId)
	);
	/** Everything loaded so far goes on the map, so it is there when the map moves. */
	const mapped = $derived.by(() => {
		if (active) return active.places;
		if (!term) return places;
		if (!toGroups) return places.filter((place) => place.searchText.includes(term));
		const matches = toFilteredGroups(places).flatMap((match) => match.places);
		return [...new Map(matches.map((place) => [place.id, place])).values()];
	});
	/** The list only has what is in view. */
	const visible = $derived(bounds ? places.filter((place) => isInBounds(bounds, place)) : []);
	const groups = $derived(toFilteredGroups(visible));
	const listed = $derived(
		term ? visible.filter((place) => place.searchText.includes(term)) : visible
	);
	const total = $derived(toGroups ? groups.length : listed.length);

	onMount(async () => {
		if (initial) {
			const zoom = Number(page.url.searchParams.get('zoom')) || LOCAL_ZOOM;
			view = { lat: initial.lat, lng: initial.lng, zoom };
		} else {
			const position = await userLocation.locate();
			located = position !== null;
			view = position ? { ...position, zoom: LOCAL_ZOOM } : DEFAULT_VIEW;
		}
		browsed = view;
	});

	const query = $derived({ ...params, back });
	const queryKey = $derived(JSON.stringify([endpoint, query]));

	// What has been loaded for `loadedKey`. Only `loaded`, which follows from it, is shown.
	let loadedKey: string | undefined;
	let loadedAreas: LoadedArea[] = [];
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- not meant to be reactive
	const results = new Map<string, Raw>();

	async function search(center: Coordinates, radius: number | undefined, signal: AbortSignal) {
		const key = loadedKey;
		const raw = await fetchPlaces<Raw & Coordinates>(
			endpoint,
			center,
			{ ...query, ...(radius && { dist: String(radius) }) },
			signal
		);
		if (key !== loadedKey) return;
		for (const result of raw) results.set(rawKey(result), result);
		// Without a radius, the results say how far the search got: all the way if there was room left.
		const reached =
			raw.length < NEAREST_LIMIT
				? Infinity
				: raw.reduce((farthest, result) => Math.max(farthest, distanceKm(center, result)), 1);
		loadedAreas.push({ center, radius: radius ?? reached });
	}

	/** Pages through the parts of the view that have not been loaded yet. */
	async function loadView(view: MapBounds, signal: AbortSignal) {
		if (loadedKey !== queryKey) {
			loadedKey = queryKey;
			loadedAreas = [];
			results.clear();
			loaded = [];
			limit = PAGE_SIZE;
		} else if (results.size) {
			// A search that was cut short may have found things that are not shown yet.
			loaded = [...results.values()];
		}
		if (!loaded.length) status = 'loading';
		loading = true;
		interrupted = false;
		incomplete = false;

		const radius = coverage === 'nearest' ? undefined : getSearchRadius(view);
		const nextGap = (planned: LoadedArea[] = []) => {
			const useful = loadedAreas.filter((area) => coverage !== 'latest' || area.radius <= radius!);
			return findGap(view, [...useful, ...planned], radius);
		};

		try {
			for (let searches = 0; searches < MAX_SEARCHES;) {
				const batch: LoadedArea[] = [];
				// Searches can only be planned ahead when it is known how far they reach.
				const size = radius ? Math.min(PARALLEL_SEARCHES, MAX_SEARCHES - searches) : 1;
				while (batch.length < size) {
					const center = nextGap(batch);
					if (!center) break;
					batch.push({ center, radius: radius ?? 0 });
				}
				if (!batch.length) break;
				searches += batch.length;
				await Promise.all(batch.map(({ center }) => search(center, radius, signal)));
				if (signal.aborted) return;
				loaded = [...results.values()];
				if (loaded.length) status = 'ready';
			}
			incomplete = nextGap() !== null;
			status = 'ready';
		} catch (cause) {
			if (signal.aborted) return;
			console.error(cause);
			interrupted = true;
			if (!loaded.length) status = 'error';
		}
		loading = false;
	}

	$effect(() => {
		const view = bounds;
		void queryKey;
		void attempt;
		if (!view) return;
		const controller = new AbortController();
		const delay = loadedKey === queryKey ? MOVE_DELAY_MS : 0;
		const timer = setTimeout(() => void loadView(view, controller.signal), delay);
		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	});

	/** Keeps the address shareable without adding a history entry for every pan of the map. */
	$effect(() => {
		if (!view || (!initial && !moved && !located)) return;
		const url = new URL(untrack(() => page.url.href));
		const values = {
			...params,
			lat: view.lat.toFixed(4),
			lng: view.lng.toFixed(4),
			zoom: view.zoom.toFixed(2),
			back
		};
		for (const [key, value] of Object.entries(values)) url.searchParams.set(key, value);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- this is the current page
		void goto(url, { shallow: true, replace: true });
	});

	$effect(() => {
		if (selectedId) untrack(() => onopen?.());
	});

	/** From halfway through the fade between the two. */
	const showsHeatmap = $derived(heatmap && !!view && view.zoom < HEATMAP_MAX_ZOOM - 0.5);

	function handleMove(next: MapView, byUser: boolean) {
		view = next;
		if (byUser) browsed = next;
		moved = true;
	}

	function toggleGroup(target: PlaceGroup<T>) {
		selectedId = null;
		activeId = activeId === target.id ? null : target.id;
		if (activeId) map?.fit(target.places);
	}

	function focusInGroup(target: PlaceGroup<T>, place: T) {
		activeId = target.id;
		map?.focus(place);
	}
</script>

{#snippet heading(name: string, tone: MarkerTone, onclick: () => void, pressed?: boolean)}
	<button
		class="flex w-full items-start gap-2 text-left text-sm font-medium hover:underline"
		title="Show on map"
		aria-pressed={pressed}
		{onclick}
	>
		<MarkerDot {tone} class="mt-1" />
		<span class="min-w-0 wrap-break-word">{name}</span>
	</button>
{/snippet}

<div class="flex w-full flex-col md:h-[calc(100svh-4rem)] md:flex-row">
	<div
		bind:clientWidth={width}
		bind:clientHeight={height}
		class="relative h-[50svh] shrink-0 md:order-2 md:h-auto md:flex-1"
	>
		{#if view}
			<PlacesMap
				bind:this={map}
				bind:selectedId
				places={mapped}
				{view}
				{popup}
				{heatmap}
				onmove={handleMove}
			/>
		{:else}
			<Skeleton class="size-full rounded-none" />
		{/if}
		<div class="absolute top-4 left-1/2 -translate-x-1/2" role="status">
			{#if loading}
				<p class={noticeClass}><LoaderIcon class="size-4 animate-spin" />Loading this area</p>
			{:else if interrupted && loaded.length}
				<Button class="shadow-lg" onclick={() => attempt++}>Loading failed. Try again</Button>
			{:else if incomplete}
				<p class={noticeClass}>Zoom in to see everything here</p>
			{/if}
		</div>
		<ul
			class="absolute bottom-8 left-2 flex flex-wrap gap-x-3 rounded-lg border bg-background/90 px-3 py-1.5 text-xs"
			aria-label="Map legend"
		>
			{#if showsHeatmap}
				<li class="flex items-center gap-2">
					Fewer sightings
					<span
						class="h-2.5 w-20 rounded-full bg-linear-to-r from-(--heat-low) via-(--heat-mid) to-(--heat-high)"
					></span>
					More
				</li>
			{:else}
				{#each legend as { tone, label } (label)}
					<li class="flex items-center gap-1.5">
						<MarkerDot {tone} />{label}
					</li>
				{/each}
			{/if}
		</ul>
	</div>

	<section class="flex flex-col md:w-96 md:border-r" aria-label={title}>
		<div class="flex flex-col gap-3 border-b p-4">
			<div>
				<h1 class="text-xl font-semibold">{title}</h1>
				{@render subtitle?.()}
			</div>
			{@render toolbar?.(listed)}
			<div class="flex gap-2">
				<NativeSelect.Root bind:value={back} aria-label="Time period">
					{#each BACK_OPTIONS as days (days)}
						<NativeSelect.Option value={String(days)}>
							{days === 1 ? 'Last day' : `Last ${days} days`}
						</NativeSelect.Option>
					{/each}
				</NativeSelect.Root>
			</div>
			<Input
				type="search"
				bind:value={filter}
				placeholder={filterLabel}
				aria-label={filterLabel}
				oninput={() => (limit = PAGE_SIZE)}
			/>
		</div>

		<div class="flex-1 overflow-y-auto p-2" aria-busy={status === 'loading'}>
			{#if !located && !moved}
				<Alert.Root class="mb-2">
					<LocateIcon />
					<Alert.Title>We couldn't get your location</Alert.Title>
					<Alert.Description>Move the map to where you want to look.</Alert.Description>
				</Alert.Root>
			{/if}

			{#if status === 'loading'}
				<div class="flex flex-col gap-2">
					{#each { length: 6 }, index (index)}<Skeleton class="h-20" />{/each}
				</div>
			{:else if status === 'error'}
				<Alert.Root variant="destructive">
					<Alert.Title>Something went wrong</Alert.Title>
					<Alert.Description>We couldn't load data from eBird.</Alert.Description>
				</Alert.Root>
				<Button class="mt-2" variant="outline" onclick={() => attempt++}>Try again</Button>
			{:else if total === 0}
				<p class="p-4 text-center text-sm text-muted-foreground">
					{term && visible.length ? 'Nothing matches your filter.' : emptyMessage}
				</p>
			{:else}
				<div class="flex items-center justify-between px-2 pb-2 text-xs text-muted-foreground">
					<p role="status">{total} {total === 1 ? noun[0] : noun[1]} in view</p>
					{#if active}
						<button
							class="font-medium text-highlight hover:underline"
							onclick={() => (activeId = null)}
						>
							Show all {noun[1]}
						</button>
					{/if}
				</div>
				<ul class="flex flex-col gap-2">
					{#if toGroups}
						{#each groups.slice(0, limit) as group (group.id)}
							<li
								class={[
									'rounded-lg border p-3',
									group.id === activeId && 'border-highlight bg-accent'
								]}
							>
								{@render heading(
									group.name,
									group.places[0].tone,
									() => toggleGroup(group),
									group.id === activeId
								)}
								{@render groupItem?.(group, (place) => focusInGroup(group, place))}
							</li>
						{/each}
					{:else}
						{#each listed.slice(0, limit) as place (place.id)}
							<li
								class={[
									'rounded-lg border p-3',
									place.id === selectedId && 'border-highlight bg-accent'
								]}
							>
								{@render heading(place.name, place.tone, () => map?.focus(place))}
								{@render item?.(place)}
							</li>
						{/each}
					{/if}
				</ul>
				{#if total > limit}
					<Button class="mt-2 w-full" variant="outline" onclick={() => (limit += PAGE_SIZE)}>
						Show more
					</Button>
				{/if}
			{/if}
		</div>
	</section>
</div>
