<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { AffiliateAdData } from './types.ts';
	import { Img } from '$lib/modules/media';

	// `inline` = the single card between two article sections; `compact` =
	// one card of the end-of-article strip. Every ad is labelled as such and
	// links out with rel="sponsored" (paid link, not an editorial endorsement).
	let { ad, variant = 'compact' }: { ad: AffiliateAdData; variant?: 'inline' | 'compact' } =
		$props();
</script>

<aside
	data-testid="affiliate-ad"
	data-slug={ad.slug}
	data-variant={variant}
	aria-label={m.affiliate_ad_label()}
	class={[
		'not-prose overflow-hidden rounded-[1.25rem] bg-white shadow-paper',
		variant === 'inline' && 'my-10 sm:flex'
	]}
>
	{#if ad.cover}
		<Img
			image={ad.cover}
			sizes={variant === 'inline' ? '(min-width: 40rem) 14rem, calc(100vw - 2rem)' : '17rem'}
			class="w-full bg-(--color-brand-soft)/20 object-cover {variant === 'inline'
				? 'aspect-[8/5] sm:aspect-auto sm:w-56 sm:shrink-0'
				: 'aspect-[8/5]'}"
		/>
	{:else if ad.imageUrl}
		<!-- The advertiser's own packshot (a bottle on white): contained, not cropped. -->
		<img
			src={ad.imageUrl}
			alt=""
			loading="lazy"
			decoding="async"
			data-testid="affiliate-ad-image"
			class="w-full bg-white object-contain p-3 {variant === 'inline'
				? 'aspect-[8/5] sm:aspect-auto sm:w-56 sm:shrink-0'
				: 'aspect-[8/5]'}"
		/>
	{/if}
	<div class="flex flex-col gap-2 p-5">
		<p class="text-[11px] font-bold tracking-[0.14em] text-(--color-ink)/60 uppercase">
			{m.affiliate_ad_label()}
		</p>
		<p class="text-[17px] leading-snug font-bold tracking-tight">{ad.name}</p>
		{#if ad.blurb}
			<p class="text-sm text-(--color-ink)/80">{ad.blurb}</p>
		{/if}
		<!-- eslint-disable svelte/no-navigation-without-resolve -- external affiliate destination, not an app route -->
		<a
			href={ad.url}
			target="_blank"
			rel="sponsored noopener noreferrer"
			data-testid="affiliate-ad-link"
			class="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-(--color-ink) px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-85"
		>
			{ad.merchant ? m.affiliate_ad_cta_merchant({ merchant: ad.merchant }) : m.affiliate_ad_cta()}
			<span aria-hidden="true">↗</span>
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	</div>
</aside>
