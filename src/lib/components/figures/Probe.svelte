<script lang="ts">
	let { n = 1 }: { n?: number } = $props();
	const doubled = $derived(n * 2);
</script>

<div class="figure" data-n={doubled}>ok {doubled}</div>
