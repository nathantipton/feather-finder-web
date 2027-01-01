<script lang="ts">
	import type { PastSighting } from '#lib/utilities/life-list.js';
	import dayjs from 'dayjs';

	interface Props {
		visits: PastSighting[];
		/** What the bird is called on the page, so only other names have to be mentioned. */
		comName: string;
		/** How many visits to show before the rest are folded away. */
		limit?: number;
	}

	let { visits, comName, limit = 5 }: Props = $props();
	let expanded = $state(false);

	const visible = $derived(expanded ? visits : visits.slice(0, limit));
</script>

<ul class="mt-2 flex flex-col gap-1 text-xs text-muted-foreground">
	{#each visible as visit (`${visit.subId} ${visit.sciName}`)}
		<li>
			<a
				class="underline"
				href="https://ebird.org/checklist/{visit.subId}"
				target="_blank"
				rel="noreferrer"
			>
				{dayjs(visit.date).format('MMM D, YYYY')}
			</a>
			· {visit.count === undefined ? 'Present' : `${visit.count} seen`}
			{#if visit.comName !== comName}· {visit.comName}{/if}
		</li>
	{/each}
</ul>
{#if visits.length > limit}
	<button
		class="mt-2 text-xs font-medium text-muted-foreground hover:underline"
		onclick={() => (expanded = !expanded)}
	>
		{expanded ? 'Show less' : `+${visits.length - limit} more`}
	</button>
{/if}
