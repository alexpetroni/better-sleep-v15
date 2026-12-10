<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';
	import { slugify } from '$lib/util/slug';
	import type { ImageSources } from '$lib/modules/media';
	import CoverField from '$lib/components/CoverField.svelte';
	import MediaPicker, { type LibraryImage } from '$lib/components/MediaPicker.svelte';
	import PillarChecklist from '$lib/components/PillarChecklist.svelte';

	let { data, form } = $props();

	// The form intentionally captures the product's INITIAL values — it is an
	// editing buffer, not a live view of server data.
	// svelte-ignore state_referenced_locally
	let draft = $state({
		name: data.product.name,
		slug: data.product.slug,
		affiliateUrl: data.product.affiliateUrl ?? '',
		merchant: data.product.merchant,
		tags: data.product.tags.join(', '),
		status: data.product.status,
		descriptionMd: data.product.descriptionMd,
		coverMediaId: data.product.coverMediaId ?? '',
		coverThumb: data.coverThumb as ImageSources | null,
		pillars: data.pillarSlugs
	});
	let slugEdited = $state(false);
	let picker = $state<'closed' | 'cover'>('closed');
	let saved = $state(false);

	const statusLabels: Record<string, () => string> = {
		draft: m.admin_product_status_draft,
		active: m.admin_product_status_active,
		archived: m.admin_product_status_archived
	};

	// Placeable = what the public site may show (service.ts `placeable`):
	// active, a link, at least one tag to match articles on.
	const placeable = $derived(
		data.product.status === 'active' && !!data.product.affiliateUrl && data.product.tags.length > 0
	);

	function onNameInput() {
		if (!slugEdited) draft.slug = slugify(draft.name);
	}

	function onPick(item: LibraryImage) {
		draft.coverMediaId = item.id;
		draft.coverThumb = item.thumb;
		picker = 'closed';
	}

	function errorMessage(code: string, detail: string): string {
		if (code === 'invalid-name') return m.admin_product_err_name();
		if (code === 'invalid-slug') return m.admin_product_err_slug();
		if (code === 'invalid-url') return m.admin_product_err_url();
		if (code === 'unknown-pillar') return m.admin_product_err_pillar({ detail });
		return m.admin_product_err_not_found();
	}
</script>

<svelte:head>
	<title>{data.product.name} · {m.admin_nav_products()}</title>
</svelte:head>

<div class="mb-4 flex items-center gap-3">
	<a href={resolve('/admin/products')} class="text-sm text-(--color-brand) hover:underline">
		← {m.admin_nav_products()}
	</a>
	<span
		data-testid="product-editor-status"
		class="rounded px-2 py-0.5 text-xs font-semibold
			{data.product.status === 'active'
			? 'bg-green-100 text-green-800'
			: 'bg-(--color-brand-soft) text-(--color-ink)'}"
	>
		{statusLabels[data.product.status]()}
	</span>
	<span
		data-testid="product-editor-placeable"
		class="rounded px-2 py-0.5 text-xs
			{placeable ? 'bg-blue-100 text-blue-800' : 'bg-(--color-brand-soft) text-(--color-ink)/70'}"
	>
		{placeable ? m.admin_product_placeable() : m.admin_product_not_placeable()}
	</span>
	{#if data.product.affiliateUrl}
		<a
			href={data.product.affiliateUrl}
			target="_blank"
			rel="noopener noreferrer"
			data-testid="product-editor-open-link"
			class="text-sm text-(--color-brand) hover:underline"
		>
			{m.admin_product_open_link()} ↗
		</a>
	{/if}
</div>

{#if form?.error}
	<p data-testid="product-editor-error" class="mb-4 rounded bg-red-50 p-3 text-sm text-red-700">
		{errorMessage(form.error, form.detail ?? '')}
	</p>
{/if}

<form
	method="POST"
	action="?/save"
	use:enhance={() =>
		async ({ update, result }) => {
			await update({ reset: false });
			if (result.type === 'success' && result.data?.slug) {
				// The server may have normalized the slug and the tags.
				draft.slug = String(result.data.slug);
				draft.tags = String(result.data.tags ?? draft.tags);
				saved = true;
				setTimeout(() => (saved = false), 2500);
			}
		}}
	class="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_18rem]"
>
	<div class="space-y-4">
		<label class="block">
			<span class="mb-1 block text-sm font-medium">{m.admin_product_name()}</span>
			<input
				type="text"
				name="name"
				required
				bind:value={draft.name}
				oninput={onNameInput}
				data-testid="product-editor-name"
				class="w-full rounded border border-(--color-brand-soft) px-3 py-2 text-lg"
			/>
		</label>

		<label class="block">
			<span class="mb-1 block text-sm font-medium">{m.admin_product_slug()}</span>
			<input
				type="text"
				name="slug"
				required
				bind:value={draft.slug}
				oninput={() => (slugEdited = true)}
				data-testid="product-editor-slug"
				class="w-full rounded border border-(--color-brand-soft) px-3 py-2 font-mono text-sm"
			/>
		</label>

		<label class="block">
			<span class="mb-1 block text-sm font-medium">{m.admin_product_affiliate_url()}</span>
			<input
				type="url"
				name="affiliateUrl"
				placeholder="https://"
				bind:value={draft.affiliateUrl}
				data-testid="product-editor-affiliate-url"
				class="w-full rounded border border-(--color-brand-soft) px-3 py-2 font-mono text-sm"
			/>
			<span class="mt-1 block text-xs text-(--color-ink)/70">
				{m.admin_product_affiliate_url_hint()}
			</span>
		</label>

		<div class="grid gap-4 sm:grid-cols-2">
			<label class="block">
				<span class="mb-1 block text-sm font-medium">{m.admin_product_merchant()}</span>
				<input
					type="text"
					name="merchant"
					bind:value={draft.merchant}
					data-testid="product-editor-merchant"
					class="w-full rounded border border-(--color-brand-soft) px-3 py-2"
				/>
			</label>
			<label class="block">
				<span class="mb-1 block text-sm font-medium">{m.admin_product_status()}</span>
				<select
					name="status"
					bind:value={draft.status}
					data-testid="product-editor-status-select"
					class="w-full rounded border border-(--color-brand-soft) px-3 py-2"
				>
					{#each ['draft', 'active', 'archived'] as status (status)}
						<option value={status}>{statusLabels[status]()}</option>
					{/each}
				</select>
			</label>
		</div>

		<label class="block">
			<span class="mb-1 block text-sm font-medium">{m.admin_tags()}</span>
			<input
				type="text"
				name="tags"
				bind:value={draft.tags}
				data-testid="product-editor-tags"
				class="w-full rounded border border-(--color-brand-soft) px-3 py-2"
			/>
			<span class="mt-1 block text-xs text-(--color-ink)/70">{m.admin_product_tags_hint()}</span>
		</label>

		<label class="block">
			<span class="mb-1 block text-sm font-medium">{m.admin_product_description()}</span>
			<textarea
				name="descriptionMd"
				rows="8"
				bind:value={draft.descriptionMd}
				data-testid="product-editor-description"
				class="w-full rounded border border-(--color-brand-soft) px-3 py-2 font-mono text-sm"
			></textarea>
			<span class="mt-1 block text-xs text-(--color-ink)/70">
				{m.admin_product_description_hint()}
			</span>
		</label>
	</div>

	<aside class="space-y-6">
		<CoverField
			bind:coverMediaId={draft.coverMediaId}
			bind:coverThumb={draft.coverThumb}
			heading={m.admin_product_cover()}
			noneText={m.admin_product_cover_none()}
			pickText={m.admin_product_cover_pick()}
			removeText={m.admin_product_cover_remove()}
			aspectClass="aspect-[8/5]"
			testidPrefix="product-editor"
			onpick={() => (picker = 'cover')}
		/>

		<PillarChecklist
			pillars={data.sitePillars}
			selected={draft.pillars}
			legend={m.admin_product_pillars()}
			testidPrefix="product-editor"
		/>

		<div class="space-y-2">
			<button
				type="submit"
				data-testid="product-editor-save"
				class="w-full rounded bg-(--color-brand) px-4 py-2 font-semibold text-white hover:opacity-90"
			>
				{m.admin_product_save()}
			</button>
			{#if saved}
				<p data-testid="product-editor-saved" class="text-center text-sm text-green-700">
					{m.admin_product_saved()}
				</p>
			{/if}
		</div>
	</aside>
</form>

{#if picker !== 'closed'}
	<MediaPicker library={data.library} onpick={onPick} onclose={() => (picker = 'closed')} />
{/if}
