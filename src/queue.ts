import {createHash} from 'node:crypto';
export type ExecutionResource={host:string;storage:string;version:string};
/** Accepted single-host/storage ownership; incompatible resources require a different queue. */
export function developmentTaskQueue(resource:ExecutionResource):string{
 if(!resource||Object.values(resource).some(value=>typeof value!=='string'||!value.trim())||!resource.host||!resource.storage||!resource.version)throw new Error('Explicit host/storage/resource version required');
 return 'accelerate-temporal-'+resource.version.replace(/[^a-zA-Z0-9_-]/g,'_')+'-'+createHash('sha256').update(JSON.stringify([resource.host,resource.storage,resource.version])).digest('hex').slice(0,24);
}
