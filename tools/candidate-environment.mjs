/** The Goal host's preview declaration. */
import {z} from 'zod';
/** The Goal host's optional local preview declaration: a base command with {port} substitution and a loopback origin template.
 * It is not an accepted check: it runs with host authority when a worker opens it. */
export const previewSchema=z.strictObject({command:z.strictObject({executable:z.string().min(1),args:z.array(z.string())}),origin:z.string().regex(/^http:\/\/(127\.0\.0\.1|localhost|\[::1\]):\{port\}(\/.*)?$/,'Loopback origin template with {port} required'),database:z.string().min(1).optional()});
