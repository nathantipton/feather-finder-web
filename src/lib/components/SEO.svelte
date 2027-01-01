<script lang="ts">
	import { page } from '$app/state';

	/** The address without `www` redirects here. */
	const SITE_URL = 'https://www.feather-finder.com';

	interface Props {
		title: string;
		description?: string;
	}

	let {
		title,
		description = 'Explore and identify species of birds that have been spotted in your vicinity.'
	}: Props = $props();

	const url = $derived(SITE_URL + page.url.pathname);
	const image = `${SITE_URL}/og_image_banner.png`;
</script>

<svelte:head>
	<title>{title} | Feather Finder</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={url} />

	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:image" content={image} />
	<meta property="og:url" content={url} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Feather Finder" />

	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={image} />
</svelte:head>
