import { createHash } from 'node:crypto';

const fixtures: Record<string,{latitude:number;longitude:number}> = {
  'indiranagar hub': {latitude:12.9784,longitude:77.6408},
  'whitefield': {latitude:12.9698,longitude:77.75},
  'peenya depot': {latitude:13.0285,longitude:77.5197},
  'malleshwaram': {latitude:13.0031,longitude:77.5643},
  'electronic city': {latitude:12.8452,longitude:77.6602},
  'hsr layout': {latitude:12.9116,longitude:77.6389}
};

export function geocodeSandbox(address: string) {
  const point = fixtures[address.trim().toLowerCase()];
  if (!point) return {matched:false,provider:'sandbox-mock',message:'Address is not present in the local fixture set'};
  return {matched:true,provider:'sandbox-mock',...point};
}

export function createLabelSandbox(trackingCode: string) {
  const checksum = createHash('sha256').update(`routesphere:${trackingCode}`).digest('hex').slice(0,16);
  return {provider:'sandbox-mock',trackingCode,labelReference:`LBL-${checksum.toUpperCase()}`,downloadUrl:null,delivered:false};
}

export async function deliverNotification(payload: {shipmentId:string;status:string}, idempotencyKey: string) {
  // Deliberately no outbound side effect: the demo provider records only safe metadata.
  console.log(JSON.stringify({level:'info',event:'notification_simulated',shipmentId:payload.shipmentId,status:payload.status,idempotencyKey,provider:'sandbox-mock'}));
  return {accepted:true,provider:'sandbox-mock',delivered:false};
}
