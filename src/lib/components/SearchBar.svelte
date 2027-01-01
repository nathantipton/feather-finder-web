<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { trackSpeciesSelected } from '#lib/analytics.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { searchSpecies } from '#lib/search.js';
	import { cn } from '#lib/utils.js';
	import SearchIcon from '@lucide/svelte/icons/search';

	interface Props {
		class?: string;
		autofocus?: boolean;
		/** Called when the search leads to another page. */
		onnavigate?: () => void;
	}

	let { class: className, autofocus = false, onnavigate }: Props = $props();

	const MIN_LENGTH = 2;
	const DEBOUNCE_MS = 200;
	const uid = $props.id();

	type Results = Awaited<ReturnType<typeof searchSpecies>>;

	let query = $state('');
	let results = $state.raw<Results | null>(null);
	let failed = $state(false);
	let open = $state(false);
	let activeIndex = $state(-1);
	let input = $state<HTMLInputElement | null>(null);
	let form = $state<HTMLFormElement>();

	const term = $derived(query.trim());
	const hits = $derived(results?.hits ?? []);
	const expanded = $derived(open && term.length >= MIN_LENGTH && (results !== null || failed));

	$effect(() => {
		if (autofocus) input?.focus();
	});

	$effect(() => {
		const current = term;
		if (current.length < MIN_LENGTH) {
			results = null;
			return;
		}
		// Set on cleanup, so a slow response can't replace the results of a newer search.
		let stale = false;
		const timer = setTimeout(() => {
			searchSpecies(current, 8)
				.then((found) => {
					if (stale) return;
					results = found;
					failed = false;
				})
				.catch(() => {
					if (stale) return;
					results = null;
					failed = true;
				})
				.finally(() => {
					if (!stale) activeIndex = -1;
				});
		}, DEBOUNCE_MS);
		return () => {
			stale = true;
			clearTimeout(timer);
		};
	});

	function leave() {
		open = false;
		query = '';
		onnavigate?.();
	}

	function select(index: number) {
		const { speciesCode } = hits[index];
		trackSpeciesSelected(speciesCode, index + 1, results?.queryID, 'Preview');
		leave();
		void goto(resolve('/species/[speciesCode]', { speciesCode }));
	}

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		if (expanded && activeIndex >= 0) return select(activeIndex);
		if (!term) return;
		const search = new URLSearchParams({ search: term });
		leave();
		void goto(`${resolve('/results')}?${search}`);
	}

	function closeUnlessInside(target: EventTarget | null) {
		if (!form?.contains(target as Node | null)) open = false;
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			open = false;
		} else if (expanded && hits.length && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
			event.preventDefault();
			const step = event.key === 'ArrowDown' ? 1 : -1;
			const start = activeIndex < 0 && step < 0 ? 0 : activeIndex;
			activeIndex = (start + step + hits.length) % hits.length;
		}
	}
</script>

<svelte:document onpointerdown={({ target }) => closeUnlessInside(target)} />

<form
	bind:this={form}
	class={cn('relative flex w-full gap-2', className)}
	action={resolve('/results')}
	autocomplete="off"
	role="search"
	onsubmit={handleSubmit}
	onfocusout={({ relatedTarget }) => {
		// A phone that hides its keyboard moves the focus to nothing, just before a tap on a bird counts.
		if (relatedTarget) closeUnlessInside(relatedTarget);
	}}
>
	<Input
		bind:ref={input}
		bind:value={query}
		class="h-9"
		name="search"
		placeholder="Search for a bird..."
		aria-label="Search for a bird"
		role="combobox"
		aria-autocomplete="list"
		aria-expanded={expanded}
		aria-controls="{uid}-list"
		aria-activedescendant={expanded && activeIndex >= 0 ? `${uid}-${activeIndex}` : undefined}
		onfocus={() => (open = true)}
		oninput={() => (open = true)}
		onkeydown={handleKeydown}
	/>
	<Button type="submit" size="icon-lg" aria-label="Search"><SearchIcon /></Button>

	{#if expanded}
		<div
			class="absolute inset-x-0 top-full z-50 mt-2 max-h-96 overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg"
		>
			{#if failed}
				<p class="p-2 text-sm text-muted-foreground">Search is unavailable right now.</p>
			{:else if hits.length === 0}
				<p class="p-2 text-sm text-muted-foreground">No birds found.</p>
			{/if}
			<ul id="{uid}-list" role="listbox" aria-label="Birds">
				{#each hits as hit, index (hit.objectID)}
					<!-- Keyboard use is handled by the input, which keeps focus while the list is open. -->
					<!-- svelte-ignore a11y_click_events_have_key_events -->
					<li
						id="{uid}-{index}"
						role="option"
						aria-selected={index === activeIndex}
						class="cursor-pointer rounded-md px-2 py-1.5 text-sm aria-selected:bg-accent"
						onpointerdown={(event) => event.preventDefault()}
						onpointermove={() => (activeIndex = index)}
						onclick={() => select(index)}
					>
						{hit.comName}
						<span class="ml-1 text-xs text-muted-foreground italic">{hit.sciName}</span>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
</form>
