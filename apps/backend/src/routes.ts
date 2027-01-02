/** The global prefix every route sits under. */
export const API_PREFIX = 'api';

/** The path of AuthController, under the global prefix. */
export const AUTH_PATH = 'auth';

/** The auth routes as the browser sees them: the global prefix, then AuthController's path. */
export const AUTH_ROUTES = `/${API_PREFIX}/${AUTH_PATH}`;

/** The path of AdminCatalogController, under the global prefix. */
export const ADMIN_CATALOG_PATH = 'admin/catalog';

/** The path of AdminWordsController, under the global prefix. */
export const ADMIN_WORDS_PATH = 'admin/words';

/** The path files of lessons go to, under the one of AdminCatalogController. */
export const IMPORT_PATH = 'import';

/** The same route as the browser sees it. */
export const IMPORT_ROUTE = `/${API_PREFIX}/${ADMIN_CATALOG_PATH}/${IMPORT_PATH}`;
