<script lang="ts">
	import { enhance } from '$app/forms';
	import { Button } from '#lib/components/ui/button/index.js';
</script>

<form method="POST" class="flex items-start gap-2 p-4" {@attach enhance()}>
	<Button type="submit" formaction="?/sync_region">Sync Region</Button>
	<Button type="submit" formaction="?/update_ranking">Update Ranking</Button>
	<Button type="submit" formaction="?/flag_hybrid">Flag Hybrid</Button>
</form>
