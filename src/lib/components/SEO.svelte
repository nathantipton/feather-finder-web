<script lang="ts">
	import { page } from '$app/state';
	import { FALLBACK_IMAGE, SITE_URL } from '#lib/site.js';
	import { parseCoordinates } from '#lib/utilities/area.js';
	import { PREVIEW_SIZE } from '#lib/utilities/static-map.js';

	interface Props {
		title: string;
		description?: string;
		/**
		 * Whether links to this page show a map, which needs a route in `/og`. With `located`, only
		 * when the link says which part of the map to open.
		 */
		map?: 'always' | 'located';
	}

	let {
		title,
		description = 'Find the birds near you that you have never seen, on a map of recent eBird sightings.',
		map
	}: Props = $props();

	const canonical = $derived(SITE_URL + page.url.pathname);
	/** The part of the map that the link opens. */
	const location = $derived.by(() => {
		const coordinates = map && parseCoordinates(page.url.searchParams);
		if (!coordinates) return '';
		const { lat, lng } = coordinates;
		const zoom = Math.round(Number(page.url.searchParams.get('zoom')) || 9);
		return `?lat=${lat.toFixed(2)}&lng=${lng.toFixed(2)}&zoom=${zoom}`;
	});
	const hasMap = $derived(map === 'always' || location !== '');
	const image = $derived(
		SITE_URL + (hasMap ? `/og${page.url.pathname}${location}` : FALLBACK_IMAGE)
	);
	const imageAlt = $derived(hasMap ? `Map for ${title}` : 'Feather Finder');
</script>

<svelte:head>
	<title>{title} | Feather Finder</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={canonical} />

	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:image" content={image} />
	<meta property="og:image:width" content={String(PREVIEW_SIZE.width)} />
	<meta property="og:image:height" content={String(PREVIEW_SIZE.height)} />
	<meta property="og:image:alt" content={imageAlt} />
	<!-- Some sites take the preview from this address, so it has to open the same map. -->
	<meta property="og:url" content={canonical + location} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Feather Finder" />

	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={image} />
	<meta name="twitter:image:alt" content={imageAlt} />
</svelte:head>
