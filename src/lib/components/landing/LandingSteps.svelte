<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';
	import { ARCHETYPE_QUIZ_SLUG } from '$lib/modules/quiz';
	import BezelCard from './BezelCard.svelte';
	import CtaButton from './CtaButton.svelte';
	import Eyebrow from './Eyebrow.svelte';
	import { reveal } from './reveal.ts';

	// Deck block 5: three steps, no more. Anchor target of the hero's
	// secondary CTA ("Vezi cum funcționează"). Step 01 IS the test, so its
	// card carries the button that starts it.
	const quizHref = resolve('/(public)/quiz/[slug]', { slug: ARCHETYPE_QUIZ_SLUG });
	const steps: Array<{ number: string; title: string; body: string; cta?: string }> = [
		{
			number: '01',
			title: m.home_steps_1_title(),
			body: m.home_steps_1_body(),
			cta: m.home_steps_1_cta()
		},
		{ number: '02', title: m.home_steps_2_title(), body: m.home_steps_2_body() },
		{ number: '03', title: m.home_steps_3_title(), body: m.home_steps_3_body() }
	];
</script>

<section
	id="cum-functioneaza"
	data-testid="landing-steps"
	class="relative scroll-mt-8 overflow-hidden py-24 md:py-32"
>
	<div class="mx-auto max-w-6xl px-5 sm:px-8">
		<div use:reveal aria-hidden="true">
			<Eyebrow label="05" />
		</div>
		<h2 use:reveal={{ delay: 90 }} class="mt-5 text-3xl font-extrabold tracking-tight sm:text-5xl">
			{m.home_steps_heading()}
		</h2>

		<ol class="mt-14 grid gap-6 md:grid-cols-3">
			{#each steps as step, i (step.number)}
				<li use:reveal={{ delay: i * 110 }}>
					<BezelCard class="h-full" innerClass="flex h-full flex-col bg-white p-7 sm:p-8">
						<span aria-hidden="true" class="font-serif text-3xl text-(--color-accent) italic">
							{step.number}
						</span>
						<h3 class="mt-3 text-xl font-bold">{step.title}</h3>
						<p class="mt-3 text-sm leading-relaxed text-(--color-ink)/70">{step.body}</p>
						{#if step.cta}
							<div class="mt-auto pt-6">
								<CtaButton href={quizHref} label={step.cta} testid="steps-quiz-cta" />
							</div>
						{/if}
					</BezelCard>
				</li>
			{/each}
		</ol>
	</div>
</section>
