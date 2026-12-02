/** Runtime commit in one checkout, invoked under that checkout's writer lock. */
import {commitCheckout} from '../tools/execution-candidates.mjs';
const {operation,checkout,message,parents}=JSON.parse(process.env.PIPELINE_CHECKOUT_GIT);
if(operation==='commit')console.log(JSON.stringify(commitCheckout(checkout,message,parents??[])));
else throw Error('Unsupported checkout operation');
