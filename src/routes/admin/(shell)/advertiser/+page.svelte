<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';
	import type { AdOffer } from '$lib/modules/advertiser';

	let { data } = $props();
</script>

{#snippet offerList(offers: AdOffer[])}
	<ul class="space-y-2">
		{#each offers as offer (offer.id)}
			<li data-testid="adsim-offer" data-offer={offer.id} class="flex items-start gap-3">
				{#if offer.imageUrl}
					<img
						src={offer.imageUrl}
						alt=""
						loading="lazy"
						class="h-14 w-10 shrink-0 object-contain"
					/>
				{/if}
				<div class="min-w-0">
					<!-- eslint-disable svelte/no-navigation-without-resolve -- external advertiser product page -->
					<a
						href={offer.url}
						target="_blank"
						rel="sponsored noopener noreferrer"
						class="font-medium text-(--color-brand) hover:underline">{offer.name} ↗</a
					>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
					<p class="text-xs text-(--color-ink)/60">
						{m.admin_adsim_score({ score: offer.score.toFixed(2) })} ·
						{m.admin_adsim_matched({ tags: offer.matchedTags.join(', ') })}
					</p>
				</div>
			</li>
		{/each}
	</ul>
{/snippet}

<svelte:head>
	<title>{m.admin_nav_advertiser()}</title>
</svelte:head>

<h1 class="mb-2 text-2xl font-bold">{m.admin_nav_advertiser()}</h1>
<p class="mb-2 max-w-3xl text-sm text-(--color-ink)/80">{m.admin_adsim_intro()}</p>
<ul class="mb-6 flex flex-wrap gap-2 text-xs">
	<li data-testid="adsim-provider" class="rounded bg-(--color-brand-soft) px-2 py-1">
		{m.admin_adsim_provider({ kind: data.providerKind })}
	</li>
	<li class="rounded bg-(--color-brand-soft) px-2 py-1">
		{m.admin_adsim_catalog({
			count: data.catalog.products,
			advertiser: data.catalog.advertiser,
			date: data.catalog.capturedAt
		})}
	</li>
	<li class="rounded bg-(--color-brand-soft) px-2 py-1">
		{m.admin_adsim_blocked_tags({ tags: data.blockedTags.join(', ') })}
	</li>
</ul>

<section class="mb-8 rounded-lg border border-(--color-brand-soft) bg-white p-4">
	<h2 class="mb-3 text-lg font-bold">{m.admin_adsim_try_heading()}</h2>
	<form method="GET" class="flex flex-wrap items-end gap-2">
		<label class="grow text-sm">
			<span class="mb-1 block">{m.admin_adsim_tags_label()}</span>
			<input
				type="text"
				name="tags"
				value={data.form.tags}
				data-testid="adsim-tags"
				placeholder={m.admin_adsim_tags_placeholder()}
				class="w-full rounded border border-(--color-brand-soft) px-3 py-2"
			/>
		</label>
		<label class="text-sm">
			<span class="mb-1 block">{m.admin_adsim_limit_label()}</span>
			<select
				name="limit"
				value={String(data.form.limit)}
				class="rounded border border-(--color-brand-soft) px-3 py-2"
			>
				<option value="1">1</option>
				<option value="2">2</option>
			</select>
		</label>
		<button
			type="submit"
			data-testid="adsim-send"
			class="rounded bg-(--color-brand) px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
		>
			{m.admin_adsim_send()}
		</button>
	</form>

	{#if data.manual}
		<div data-testid="adsim-manual" class="mt-4 grid gap-4 lg:grid-cols-2">
			<div>
				<h3 class="mb-1 text-sm font-semibold">{m.admin_adsim_request()}</h3>
				<code class="block rounded bg-(--color-brand-soft)/40 p-2 text-xs break-all">
					GET {data.manual.path}
				</code>
				<div class="mt-3">
					{#if data.manual.response.offers.length > 0}
						{@render offerList(data.manual.response.offers)}
					{:else}
						<p class="text-sm text-(--color-ink)/70">{m.admin_adsim_no_offers()}</p>
					{/if}
				</div>
			</div>
			<div>
				<h3 class="mb-1 text-sm font-semibold">{m.admin_adsim_response()}</h3>
				<pre
					data-testid="adsim-response"
					class="max-h-96 overflow-auto rounded bg-(--color-ink) p-3 text-xs text-white">{JSON.stringify(
						data.manual.response,
						null,
						2
					)}</pre>
			</div>
		</div>
	{/if}
</section>

<section class="mb-8">
	<h2 class="mb-1 text-lg font-bold">{m.admin_adsim_articles_heading()}</h2>
	<p class="mb-3 text-sm text-(--color-ink)/70" data-testid="adsim-summary">
		{m.admin_adsim_articles_summary({ withOffers: data.withOffers, total: data.rows.length })}
	</p>
	<table
		data-testid="adsim-table"
		class="w-full rounded-lg border border-(--color-brand-soft) bg-white text-sm"
	>
		<thead>
			<tr class="border-b border-(--color-brand-soft) text-left">
				<th class="px-3 py-2">{m.admin_adsim_col_article()}</th>
				<th class="px-3 py-2">{m.admin_adsim_col_tags()}</th>
				<th class="px-3 py-2">{m.admin_adsim_col_offers()}</th>
			</tr>
		</thead>
		<tbody>
			{#each data.rows as row (row.id)}
				<tr
					data-testid="adsim-row"
					data-slug={row.slug}
					class="border-b border-(--color-brand-soft)/50 align-top"
				>
					<td class="px-3 py-2">
						<a
							href={resolve('/admin/(shell)/articles/[id]', { id: row.id })}
							class="font-medium hover:underline">{row.title}</a
						>
					</td>
					<td class="px-3 py-2">
						<ul class="flex flex-wrap gap-1">
							{#each row.tags as tag (tag)}
								<li class="rounded bg-(--color-brand-soft) px-1.5 py-0.5 text-xs">{tag}</li>
							{/each}
						</ul>
					</td>
					<td class="px-3 py-2">
						{#if row.blocked}
							<span class="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-900"
								>{m.admin_adsim_blocked()}</span
							>
						{:else if row.offers.length === 0}
							<span class="text-xs text-(--color-ink)/60">{m.admin_adsim_no_offers()}</span>
						{:else}
							{@render offerList(row.offers)}
						{/if}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</section>

<section>
	<h2 class="mb-3 text-lg font-bold">{m.admin_adsim_vocab_heading()}</h2>
	<table
		data-testid="adsim-vocabulary"
		class="rounded-lg border border-(--color-brand-soft) bg-white text-sm"
	>
		<thead>
			<tr class="border-b border-(--color-brand-soft) text-left">
				<th class="px-3 py-2">{m.admin_adsim_col_tag()}</th>
				<th class="px-3 py-2 text-right">{m.admin_adsim_col_articles()}</th>
				<th class="px-3 py-2 text-right">{m.admin_adsim_col_products()}</th>
			</tr>
		</thead>
		<tbody>
			{#each data.vocabulary as v (v.tag)}
				<tr class="border-b border-(--color-brand-soft)/50">
					<td class="px-3 py-1">
						<a
							href="{resolve('/admin/advertiser')}?tags={encodeURIComponent(v.tag)}"
							class="hover:underline">{v.tag}</a
						>
					</td>
					<td class="px-3 py-1 text-right tabular-nums">{v.articles}</td>
					<td class="px-3 py-1 text-right tabular-nums">{v.products}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</section>
