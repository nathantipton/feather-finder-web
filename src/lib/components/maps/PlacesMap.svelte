<script lang="ts" module>
	export interface MapView {
		lat: number;
		lng: number;
		zoom: number;
	}

	/** With `heatmap` on, single markers take over from this zoom level. */
	export const HEATMAP_MAX_ZOOM = 9;
</script>

<script lang="ts" generics="T extends Place">
	import { PUBLIC_MAPBOX_ACCESS_TOKEN } from '$app/env/public';
	import { userLocation } from '#lib/state/user-location.svelte.js';
	import { wrapLongitude } from '#lib/utilities/area.js';
	import type { Place } from '#lib/utilities/places.js';
	import type { FeatureCollection, Point } from 'geojson';
	import type { ExpressionSpecification, GeoJSONSource, Map as MapboxMap, Popup } from 'mapbox-gl';
	import { mode } from 'mode-watcher';
	import { onMount, type Snippet } from 'svelte';

	interface Props {
		places: T[];
		/** Where the map starts. Later changes are ignored, as the user is in control by then. */
		view: MapView;
		interactive?: boolean;
		/** Show density instead of clusters when zoomed out. Can't be changed later. */
		heatmap?: boolean;
		selectedId?: string | null;
		popup?: Snippet<[T]>;
		/** `byUser` is false when the map moved by itself, such as to show a selected place. */
		onmove?: (view: MapView, byUser: boolean) => void;
	}

	let {
		places,
		view,
		interactive = true,
		heatmap = false,
		selectedId = $bindable(null),
		popup,
		onmove
	}: Props = $props();

	const SOURCE = 'places';
	const STYLES = {
		light: 'mapbox://styles/mapbox/navigation-day-v1',
		dark: 'mapbox://styles/mapbox/navigation-night-v1'
	};

	let container: HTMLDivElement;
	let popupContent: HTMLDivElement;
	let mapbox = $state.raw<typeof import('mapbox-gl').default>();
	let map = $state.raw<MapboxMap>();
	let failed = $state(false);

	const style = $derived(STYLES[mode.current ?? 'dark']);
	const selected = $derived(places.find((place) => place.id === selectedId));
	const geojson = $derived<FeatureCollection<Point>>({
		type: 'FeatureCollection',
		features: places.map(({ id, tone, lat, lng }) => ({
			type: 'Feature',
			properties: { id, tone },
			geometry: { type: 'Point', coordinates: [lng, lat] }
		}))
	});

	/** Runs again after every style change, because a new style drops all sources and layers. */
	function addLayers(target: MapboxMap) {
		if (target.getSource(SOURCE)) return;
		// Mapbox can't resolve CSS variables, so the theme colors are looked up for it.
		const theme = getComputedStyle(container);
		const color = (name: string) => theme.getPropertyValue(name).trim();

		target.addSource(SOURCE, {
			type: 'geojson',
			data: geojson,
			cluster: !heatmap,
			// Only merge markers that would cover each other, and none at all from zoom 10.
			clusterRadius: 18,
			clusterMaxZoom: 9
		});
		if (heatmap) addHeatmap(target, color);
		else addClusters(target, color);

		const opacity: ExpressionSpecification | number = heatmap
			? ['interpolate', ['linear'], ['zoom'], HEATMAP_MAX_ZOOM - 1, 0, HEATMAP_MAX_ZOOM, 1]
			: 1;
		target.addLayer({
			id: 'points',
			type: 'circle',
			minzoom: heatmap ? HEATMAP_MAX_ZOOM - 1 : 0,
			source: SOURCE,
			filter: ['!', ['has', 'point_count']],
			paint: {
				'circle-opacity': opacity,
				'circle-stroke-opacity': opacity,
				'circle-color': [
					'match',
					['to-string', ['get', 'tone']],
					'recent',
					color('--marker-recent'),
					'1',
					color('--marker-1'),
					'2',
					color('--marker-2'),
					'3',
					color('--marker-3'),
					color('--marker-4')
				],
				'circle-radius': 8,
				'circle-stroke-color': [
					'case',
					['==', ['get', 'tone'], 'recent'],
					color('--marker-recent-outline'),
					color('--marker-outline')
				],
				'circle-stroke-width': 2
			}
		});
	}

	function addHeatmap(target: MapboxMap, color: (name: string) => string) {
		target.addLayer({
			id: 'heatmap',
			type: 'heatmap',
			source: SOURCE,
			maxzoom: HEATMAP_MAX_ZOOM,
			paint: {
				'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 3, 6, HEATMAP_MAX_ZOOM, 26],
				'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 3, 0.04, HEATMAP_MAX_ZOOM, 0.5],
				'heatmap-color': [
					'interpolate',
					['linear'],
					['heatmap-density'],
					0,
					'rgba(0, 0, 0, 0)',
					0.1,
					color('--heat-low'),
					0.45,
					color('--heat-mid'),
					1,
					color('--heat-high')
				],
				// Fades out while the markers fade in.
				'heatmap-opacity': [
					'interpolate',
					['linear'],
					['zoom'],
					HEATMAP_MAX_ZOOM - 1,
					0.85,
					HEATMAP_MAX_ZOOM,
					0
				]
			}
		});
	}

	function addClusters(target: MapboxMap, color: (name: string) => string) {
		target.addLayer({
			id: 'clusters',
			type: 'circle',
			source: SOURCE,
			filter: ['has', 'point_count'],
			paint: {
				'circle-color': color('--primary'),
				'circle-stroke-color': color('--marker-outline'),
				'circle-stroke-width': 2,
				'circle-radius': ['step', ['get', 'point_count'], 14, 10, 18, 50, 24]
			}
		});
		target.addLayer({
			id: 'cluster-counts',
			type: 'symbol',
			source: SOURCE,
			filter: ['has', 'point_count'],
			layout: {
				'text-field': ['get', 'point_count_abbreviated'],
				'text-size': 12,
				'text-allow-overlap': true
			},
			paint: { 'text-color': color('--primary-foreground') }
		});
	}

	function addInteraction(target: MapboxMap) {
		const layers = heatmap ? ['points'] : ['points', 'clusters'];

		target.on('click', (event) => {
			const [feature] = target.queryRenderedFeatures(event.point, { layers });
			const clusterId = feature?.properties?.cluster_id as number | undefined;
			if (clusterId === undefined) {
				selectedId = (feature?.properties?.id as string | undefined) ?? null;
				return;
			}
			const center = (feature.geometry as Point).coordinates as [number, number];
			target.getSource<GeoJSONSource>(SOURCE)?.getClusterExpansionZoom(clusterId, (error, zoom) => {
				if (error || zoom == null) return;
				target.easeTo({ center, zoom }, { originalEvent: event.originalEvent });
			});
		});
		for (const layer of layers) {
			target.on('mouseenter', layer, () => (target.getCanvas().style.cursor = 'pointer'));
			target.on('mouseleave', layer, () => (target.getCanvas().style.cursor = ''));
		}
		target.on('moveend', (event) => {
			const { lat, lng } = target.getCenter();
			const byUser = 'originalEvent' in event && !!event.originalEvent;
			onmove?.({ lat, lng: wrapLongitude(lng), zoom: target.getZoom() }, byUser);
		});
	}

	onMount(() => {
		let instance: MapboxMap | undefined;
		let destroyed = false;

		// Mapbox is large and only works in the browser, so it gets loaded on demand.
		import('mapbox-gl')
			.then(({ default: gl }) => {
				if (destroyed) return;
				instance = new gl.Map({
					accessToken: PUBLIC_MAPBOX_ACCESS_TOKEN,
					container,
					style,
					center: [view.lng, view.lat],
					zoom: view.zoom,
					interactive,
					attributionControl: false,
					performanceMetricsCollection: false
				});
				instance.addControl(new gl.AttributionControl({ compact: true }), 'bottom-right');
				if (interactive) {
					instance.addControl(new gl.NavigationControl({ showCompass: false }), 'top-left');
					addInteraction(instance);
				}
				mapbox = gl;
				map = instance;
			})
			.catch((cause) => {
				console.error('The map could not be loaded', cause);
				failed = true;
			});

		return () => {
			destroyed = true;
			instance?.remove();
		};
	});

	$effect(() => {
		const target = map;
		if (!target) return;
		const add = () => addLayers(target);
		target.on('style.load', add);
		if (target.isStyleLoaded()) add();
		return () => target.off('style.load', add);
	});

	let appliedStyle: string | undefined;
	$effect(() => {
		if (!map) return;
		if (appliedStyle && appliedStyle !== style) {
			// Without a full reload the sources and layers of this component would be lost
			// silently, as `style.load` only fires when the style is replaced.
			map.setStyle(style, {
				diff: false,
				localFontFamily: undefined,
				localIdeographFontFamily: undefined
			});
		}
		appliedStyle = style;
	});

	$effect(() => {
		const data = geojson;
		map?.getSource<GeoJSONSource>(SOURCE)?.setData(data);
	});

	$effect(() => {
		if (!map || !mapbox || !userLocation.coordinates) return;
		const element = document.createElement('div');
		element.className = 'current-location-marker';
		const marker = new mapbox.Marker({ element }).setLngLat(userLocation.coordinates).addTo(map);
		return () => marker.remove();
	});

	$effect(() => {
		if (!map || !mapbox || !popup || !selected) return;
		const { id, lat, lng } = selected;
		const instance: Popup = new mapbox.Popup({ offset: 14, maxWidth: '300px', closeOnClick: false })
			.setLngLat([lng, lat])
			.setDOMContent(popupContent)
			.addTo(map);
		const clear = () => {
			if (selectedId === id) selectedId = null;
		};
		instance.on('close', clear);
		return () => {
			instance.off('close', clear);
			instance.remove();
		};
	});

	type MapAction = (map: MapboxMap, gl: NonNullable<typeof mapbox>) => void;
	let pendingAction: MapAction | undefined;

	/** The list can be used before the map has loaded, so the last request waits for it. */
	function whenReady(action: MapAction) {
		if (map && mapbox) action(map, mapbox);
		else pendingAction = action;
	}

	$effect(() => {
		if (!map || !mapbox) return;
		pendingAction?.(map, mapbox);
		pendingAction = undefined;
	});

	/** Zooms to show all of the given places. */
	export function fit(targets: T[]) {
		if (!targets.length) return;
		whenReady((target, gl) => {
			const bounds = new gl.LngLatBounds();
			for (const { lng, lat } of targets) bounds.extend([lng, lat]);
			target.fitBounds(bounds, { padding: 64, maxZoom: 13 });
		});
	}

	/** Brings a place into view, close enough that it is not hidden in a cluster. */
	export function focus(place: T) {
		selectedId = place.id;
		whenReady((target) =>
			target.easeTo({ center: [place.lng, place.lat], zoom: Math.max(target.getZoom(), 12) })
		);
	}
</script>

<div class="relative size-full">
	<div bind:this={container} class="size-full"></div>
	{#if failed}
		<p class="absolute inset-0 grid place-items-center p-4 text-center text-muted-foreground">
			The map could not be loaded.
		</p>
	{/if}
	<!-- Mapbox moves the inner element into its popup, while Svelte keeps it up to date. -->
	<div hidden>
		<div bind:this={popupContent}>
			{#if selected}{@render popup?.(selected)}{/if}
		</div>
	</div>
</div>
