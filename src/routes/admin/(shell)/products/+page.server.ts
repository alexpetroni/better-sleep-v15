import { getDb } from '$lib/db';
import { createProduct, listProducts } from '$lib/modules/affiliate/server';
import { createEntityAction, parseListFilter } from '$lib/server/forms';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const { status, search, filter } = parseListFilter(url, ['draft', 'active', 'archived']);
	const products = await listProducts({ db: getDb() }, { status, search });
	return { products, filter };
};

export const actions: Actions = {
	create: createEntityAction({
		field: 'name',
		require: 'admin',
		create: (name) => createProduct({ db: getDb() }, { name }),
		redirectTo: (product) => `/admin/products/${product.id}`
	})
};
