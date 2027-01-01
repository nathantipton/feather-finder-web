<script lang="ts">
	import { resolve } from '$app/paths';
	import SeenBirds from '#lib/components/SeenBirds.svelte';
	import SEO from '#lib/components/SEO.svelte';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { lifeList } from '#lib/state/life-list.svelte.js';
	import {
		clearPastSightings,
		loadPastSightings,
		savePastSightings
	} from '#lib/state/past-sightings.js';
	import {
		LifeListError,
		matchLifeList,
		toCsv,
		type LifeListMatch,
		type PastSighting,
		type SpeciesCodes
	} from '#lib/utilities/life-list.js';
	import { onMount } from 'svelte';

	let chosen = $state('');
	let importing = $state(false);
	let failure = $state('');
	let result = $state.raw<LifeListMatch & { added: number }>();
	let confirming = $state(false);
	let sightings = $state.raw<PastSighting[]>([]);

	const birds = (count: number) =>
		`${count.toLocaleString('en')} ${count === 1 ? 'bird' : 'birds'}`;

	async function showSightings() {
		try {
			sightings = await loadPastSightings();
		} catch (cause) {
			console.error('Could not read past sightings', cause);
			failure = "We couldn't read when and where you saw your birds from this browser.";
		}
	}

	onMount(showSightings);

	async function importFile(event: Event & { currentTarget: HTMLInputElement }) {
		const file = event.currentTarget.files?.[0];
		if (!file) return;
		importing = true;
		failure = '';
		result = undefined;
		try {
			if (/\.zip$/i.test(file.name)) {
				throw new LifeListError('Unzip this file first, then choose the .csv file inside.');
			}
			const [csv, response] = await Promise.all([
				file.text(),
				fetch(resolve('/api/ebird/taxonomy'))
			]);
			if (!response.ok) throw new Error(`Taxonomy responded ${response.status}`);
			const match = matchLifeList(csv, (await response.json()) as SpeciesCodes);
			result = { ...match, added: lifeList.add(match.species, match.comNames) };
			try {
				await savePastSightings(match.sightings);
				await showSightings();
			} catch (cause) {
				console.error(cause);
				failure = "Your birds were added, but your browser didn't let us save when you saw them.";
			}
		} catch (cause) {
			if (cause instanceof LifeListError) {
				failure = cause.message;
			} else {
				console.error(cause);
				failure = "We couldn't read your birds. Please try again.";
			}
		}
		importing = false;
		// Otherwise choosing the same file again would do nothing.
		chosen = '';
	}

	async function exportFile() {
		failure = '';
		try {
			const csv = toCsv(lifeList.species, await loadPastSightings(), lifeList.comNames);
			const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
			const link = document.createElement('a');
			link.href = url;
			link.download = 'feather-finder-life-list.csv';
			link.click();
			// Some browsers only start reading the file after this.
			setTimeout(() => URL.revokeObjectURL(url), 60_000);
		} catch (cause) {
			console.error(cause);
			failure = "We couldn't export your list. Please try again.";
		}
	}

	async function clear() {
		lifeList.clear();
		result = undefined;
		confirming = false;
		failure = '';
		try {
			await clearPastSightings();
			sightings = [];
		} catch (cause) {
			console.error(cause);
			failure = "We couldn't remove when and where you saw your birds from this browser.";
		}
	}
</script>

{#snippet names(title: string, list: string[])}
	{#if list.length}
		<details class="mt-2">
			<summary class="cursor-pointer">{title}</summary>
			<ul class="mt-1 list-disc pl-5">
				{#each list as name (name)}<li>{name}</li>{/each}
			</ul>
		</details>
	{/if}
{/snippet}

<SEO
	title="Life List"
	description="Import your life list from eBird, look up when and where you saw each bird, and find the ones near you that you have never seen."
/>

<div class="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-10">
	<div>
		<h1 class="text-2xl font-semibold">Your life list</h1>
		<p class="mt-2 text-muted-foreground">
			Add the birds you have seen, and the map can show only the ones that are new for you. Your
			list stays in this browser and is never uploaded. An import also adds when and where you saw
			each bird. Add this site to your home screen to look them up without a signal.
		</p>
	</div>

	{#if lifeList.size}
		<section class="flex flex-col gap-4 rounded-xl border bg-card p-4" aria-label="Your birds">
			<p class="text-lg font-medium">You have seen {birds(lifeList.size)}</p>
			<div class="flex flex-wrap gap-2">
				<Button href={resolve('/notable')} onclick={() => (lifeList.onlyNew = true)}>
					Find birds that are new for you
				</Button>
				<Button variant="outline" onclick={exportFile}>Export list</Button>
				{#if confirming}
					<Button variant="destructive" onclick={clear}>Yes, remove all</Button>
					<Button variant="ghost" onclick={() => (confirming = false)}>Keep them</Button>
				{:else}
					<Button variant="ghost" onclick={() => (confirming = true)}>Clear list</Button>
				{/if}
			</div>
			<SeenBirds {sightings} />
		</section>
	{/if}

	<section class="flex flex-col gap-4">
		<h2 class="text-xl font-semibold">Import from eBird</h2>
		<ol class="list-decimal space-y-1 pl-5">
			<li>
				Request your data on eBird's
				<a
					class="underline"
					href="https://ebird.org/downloadMyData"
					target="_blank"
					rel="noreferrer"
				>
					Download My Data
				</a> page. They email you a link.
			</li>
			<li>Download the file and unzip it.</li>
			<li>Choose <strong>MyEBirdData.csv</strong> here.</li>
		</ol>
		<Input
			type="file"
			bind:value={chosen}
			accept=".csv,.zip"
			aria-label="eBird data file"
			disabled={importing || !lifeList.loaded}
			onchange={importFile}
		/>
		<div role="status">
			{#if importing}
				<p class="text-sm text-muted-foreground">Looking up your birds</p>
			{:else if result}
				<Alert.Root>
					<Alert.Title>
						Found {birds(result.species.size)}, {result.added.toLocaleString('en')} new to your list
					</Alert.Title>
					<Alert.Description>
						{@render names(
							`${result.skipped.length} skipped, as they could be more than one species`,
							result.skipped
						)}
						{@render names(
							`${result.unmatched.length} not recognized, perhaps because eBird renamed them`,
							result.unmatched
						)}
					</Alert.Description>
				</Alert.Root>
			{/if}
		</div>
		{#if failure}
			<Alert.Root variant="destructive"><Alert.Title>{failure}</Alert.Title></Alert.Root>
		{/if}
		{#if !lifeList.saved}
			<Alert.Root variant="destructive">
				<Alert.Title>Your browser didn't let us save your list</Alert.Title>
				<Alert.Description>It works for now, but will be gone when you leave.</Alert.Description>
			</Alert.Root>
		{/if}
		<p class="text-sm text-muted-foreground">
			A list that you exported here can be imported the same way, such as on your phone.
		</p>
		<p class="text-sm text-muted-foreground">
			eBird doesn't let apps follow your list, so import a new file now and then, or press "Seen it"
			on the page of a bird. Importing never removes birds.
		</p>
	</section>
</div>
