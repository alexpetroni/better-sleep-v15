import { error, fail } from '@sveltejs/kit';
import { getDb } from '$lib/db';
import type { ProductStatus } from '$lib/modules/affiliate';
import { getProduct, updateProduct, type ProductPatch } from '$lib/modules/affiliate/server';
import { imgSources } from '$lib/modules/media/server';
import { failResult, formStr, formStrAll, requireAdmin } from '$lib/server/forms';
import { loadLibraryImages } from '$lib/server/media-library';
import { resolveSitePillars } from '$lib/server/site';
import { parseTagList } from '$lib/util/tags';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const found = await getProduct({ db: getDb() }, params.id);
	if (!found) error(404);

	// The cover thumb comes with the product itself, so the editor does not
	// depend on the (paginated) library containing it.
	return {
		product: found.product,
		pillarSlugs: found.pillarSlugs,
		sitePillars: resolveSitePillars(),
		coverThumb: found.cover?.key ? imgSources(found.cover, { w: 240, h: 180, fit: 'fill' }) : null,
		library: await loadLibraryImages()
	};
};

const STATUSES: ProductStatus[] = ['draft', 'active', 'archived'];

function patchFrom(form: FormData): ProductPatch | { error: string; detail: string } {
	const statusRaw = formStr(form, 'status');
	if (!STATUSES.includes(statusRaw as ProductStatus)) {
		return { error: 'invalid-status', detail: statusRaw };
	}
	return {
		name: formStr(form, 'name'),
		slug: formStr(form, 'slug'),
		descriptionMd: formStr(form, 'descriptionMd'),
		affiliateUrl: formStr(form, 'affiliateUrl'),
		merchant: formStr(form, 'merchant'),
		tags: parseTagList(formStr(form, 'tags')),
		status: statusRaw as ProductStatus,
		coverMediaId: formStr(form, 'coverMediaId') || null,
		pillarSlugs: formStrAll(form, 'pillars')
	};
}

export const actions: Actions = {
	save: async ({ request, params, locals }) => {
		requireAdmin(locals);
		const patch = patchFrom(await request.formData());
		if ('error' in patch) return fail(400, patch);

		const result = await updateProduct({ db: getDb() }, params.id, patch);
		if (!result.ok) return failResult(result);
		return { saved: true, slug: result.value.slug, tags: result.value.tags.join(', ') };
	}
};
