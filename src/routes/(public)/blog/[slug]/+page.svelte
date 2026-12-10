<script lang="ts">
	import { formatDate } from '$lib/util/date';
	import Seo from '$lib/components/Seo.svelte';
	import { m } from '$lib/paraglide/messages';
	import { Img } from '$lib/modules/media';
	import { AffiliateAd } from '$lib/modules/affiliate';

	let { data } = $props();
</script>

<Seo
	title={data.article.seoTitle || `${data.article.title} · ${data.site.name}`}
	description={data.article.seoDescription || data.article.excerpt}
	canonical={data.canonical}
	siteName={data.site.name}
	ogType="article"
	ogImage={data.ogImage}
	ogImageAlt={data.ogImageAlt}
	jsonLd={data.jsonLd}
/>

<article data-testid="article-page">
	<header class="mb-10">
		<h1
			class="mb-4 max-w-3xl text-4xl leading-[1.02] font-extrabold tracking-[-0.03em] text-balance sm:text-5xl"
			data-testid="article-title"
		>
			{data.article.title}
		</h1>
		{#if data.article.publishedAt}
			<p class="text-sm text-(--color-ink)/70">
				{m.blog_published_on({ date: formatDate(data.article.publishedAt, 'long') })}
			</p>
		{/if}
		{#if data.cover}
			<Img
				image={data.cover}
				sizes="(min-width: 56rem) 54rem, calc(100vw - 2rem)"
				class="mt-8 w-full rounded-[1.5rem] bg-(--color-brand-soft)/20 shadow-paper"
				loading="eager"
			/>
		{/if}
	</header>

	<div
		class="prose prose-lg max-w-none prose-headings:tracking-tight prose-a:text-(--color-accent) prose-blockquote:font-serif prose-blockquote:text-2xl prose-blockquote:font-normal prose-blockquote:not-italic prose-blockquote:border-(--color-accent)"
		data-testid="article-body"
	>
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitized server-side by the markdown pipeline -->
		{@html data.body.before}
		{#if data.inlineAd}
			<AffiliateAd ad={data.inlineAd} variant="inline" />
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitized server-side by the markdown pipeline -->
			{@html data.body.after}
		{/if}
	</div>

	{#if data.endAds.length > 0}
		<section class="mt-14" data-testid="affiliate-ads-end" aria-labelledby="affiliate-ads-heading">
			<h2 id="affiliate-ads-heading" class="mb-2 text-2xl font-extrabold tracking-tight">
				{m.affiliate_ads_heading()}
			</h2>
			<p class="mb-6 text-sm text-(--color-ink)/70">{m.affiliate_ads_disclosure()}</p>
			<ul class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
				{#each data.endAds as ad (ad.slug)}
					<li><AffiliateAd {ad} /></li>
				{/each}
			</ul>
		</section>
	{/if}
</article>
