// Runs the goal loop Workflow and its Activities against a local Temporal server (`temporal server start-dev`).
import { NativeConnection, Worker } from '@temporalio/worker';
import { fileURLToPath } from 'node:url';
import * as activities from './activities.ts';
import { TASK_QUEUE } from './contract.ts';

const connection = await NativeConnection.connect({ address: process.env.TEMPORAL_ADDRESS ?? 'localhost:7233' });
const worker = await Worker.create({
  connection,
  taskQueue: TASK_QUEUE,
  workflowsPath: fileURLToPath(new URL('./workflow.ts', import.meta.url)),
  activities,
});
console.log(`Worker polling task queue "${TASK_QUEUE}". Stop with Ctrl-C.`);
await worker.run();
await connection.close();
