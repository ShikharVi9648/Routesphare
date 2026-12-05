import { pool } from './db.js';
import { deliverNotification } from './integrations.js';

const pollMs = 1500;
let stopped = false;
let lastDelayScan = 0;
async function scanDelayedShipments() {
  const result=await pool.query(`INSERT INTO outbox_jobs(job_key,job_type,payload)
    SELECT 'shipment:delayed:'||id::text||':'||extract(epoch FROM delivery_before)::bigint::text,
      'shipment.delivery.delayed',jsonb_build_object('shipmentId',id,'status','delayed')
    FROM shipments WHERE delivery_before < now() AND status NOT IN ('delivered','failed','cancelled')
    ON CONFLICT(job_key) DO NOTHING RETURNING id`);
  if (result.rowCount) console.log(JSON.stringify({level:'info',event:'delayed_shipments_detected',count:result.rowCount}));
}
async function processOne() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query("SELECT id,job_key,job_type,payload,attempts FROM outbox_jobs WHERE ((status='pending' AND available_at<=now()) OR (status='processing' AND locked_at < now()-interval '2 minutes')) ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED");
    const job = result.rows[0];
    if (!job) { await client.query('COMMIT'); return false; }
    await client.query("UPDATE outbox_jobs SET status='processing',locked_at=now(),attempts=attempts+1 WHERE id=$1", [job.id]);
    await client.query('COMMIT');
    try {
      if (job.job_type === 'shipment.status.changed' || job.job_type === 'shipment.delivery.delayed') await deliverNotification(job.payload,job.job_key);
      else throw new Error('Unsupported job type');
      await pool.query("UPDATE outbox_jobs SET status='succeeded',completed_at=now(),locked_at=NULL,last_error=NULL WHERE id=$1", [job.id]);
    } catch {
      const attempts = Number(job.attempts) + 1;
      const dead = attempts >= 5;
      const delaySeconds = Math.min(300, 2 ** attempts * 5);
      await pool.query("UPDATE outbox_jobs SET status=$2,locked_at=NULL,available_at=now()+($3 * interval '1 second'),last_error=$4 WHERE id=$1", [job.id, dead ? 'dead_letter' : 'pending', delaySeconds, 'provider_delivery_failed']);
      console.error(JSON.stringify({level:'error',event:'outbox_delivery_failed',jobId:job.id,attempts,deadLetter:dead}));
    }
    return true;
  } catch (error) { await client.query('ROLLBACK').catch(()=>undefined); throw error; }
  finally { client.release(); }
}

async function run() {
  console.log(JSON.stringify({level:'info',message:'Outbox worker started'}));
  while (!stopped) {
    try {
      if (Date.now()-lastDelayScan > 60000) { await scanDelayedShipments(); lastDelayScan=Date.now(); }
      if (!await processOne()) await new Promise(resolve => setTimeout(resolve, pollMs));
    }
    catch (error) { console.error(JSON.stringify({level:'error',message:error instanceof Error ? error.message : 'worker failure'})); await new Promise(resolve => setTimeout(resolve, pollMs)); }
  }
  await pool.end();
}
const stop = () => { stopped = true; };
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
void run();
