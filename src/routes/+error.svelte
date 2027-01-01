<script lang="ts">
	import { page } from '$app/state';
	import ErrorMessage from '#lib/components/ErrorMessage.svelte';
</script>

<ErrorMessage
	title={page.status === 404 ? 'Not found' : 'Something went wrong'}
	message={page.error?.message ?? 'Please try again later.'}
/>
