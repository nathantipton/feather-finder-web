<script lang="ts">
	import { page } from '$app/state';
	import ErrorMessage from '#lib/components/ErrorMessage.svelte';
	import { online } from 'svelte/reactivity/window';
</script>

{#if online.current === false}
	<ErrorMessage title="No connection" message="This page needs one. Please try again later." />
{:else}
	<ErrorMessage
		title={page.status === 404 ? 'Not found' : 'Something went wrong'}
		message={page.error?.message ?? 'Please try again later.'}
	/>
{/if}
