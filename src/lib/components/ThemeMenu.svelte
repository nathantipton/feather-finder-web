<script lang="ts">
	import { buttonVariants } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import MonitorIcon from '@lucide/svelte/icons/monitor';
	import MoonIcon from '@lucide/svelte/icons/moon';
	import SunIcon from '@lucide/svelte/icons/sun';
	import { setMode, systemPrefersMode, userPrefersMode } from 'mode-watcher';

	const options = $derived([
		{ value: 'light', label: 'Light', icon: SunIcon },
		{ value: 'dark', label: 'Dark', icon: MoonIcon },
		{
			value: 'system',
			label: `System (${systemPrefersMode.current ?? 'light'})`,
			icon: MonitorIcon
		}
	] as const);
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger class={buttonVariants({ variant: 'ghost', size: 'icon-lg' })}>
		<SunIcon class="dark:hidden" />
		<MoonIcon class="hidden dark:block" />
		<span class="sr-only">Change theme</span>
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end" class="w-auto">
		<DropdownMenu.RadioGroup
			aria-label="Theme"
			bind:value={() => userPrefersMode.current, (value) => setMode(value)}
		>
			{#each options as { value, label, icon: Icon } (value)}
				<DropdownMenu.RadioItem {value} closeOnSelect>
					<Icon />{label}
				</DropdownMenu.RadioItem>
			{/each}
		</DropdownMenu.RadioGroup>
	</DropdownMenu.Content>
</DropdownMenu.Root>
