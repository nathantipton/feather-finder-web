<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';

	let { title, message }: { title: string; message: string } = $props();
</script>

<div class="flex w-full flex-col items-center justify-center gap-4 p-8 text-center">
	<h1 class="text-2xl font-semibold">{title}</h1>
	<p class="text-muted-foreground">{message}</p>
	<Button href={resolve('/')}>Go back home</Button>
</div>
