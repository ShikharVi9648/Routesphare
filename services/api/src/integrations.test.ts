import { describe, expect, it } from 'vitest';
import { createLabelSandbox, geocodeSandbox } from './integrations.js';

describe('sandbox provider adapters', () => {
  it('returns only declared mock geocoding fixtures', () => {
    expect(geocodeSandbox('Whitefield')).toMatchObject({matched:true,provider:'sandbox-mock',latitude:12.9698});
    expect(geocodeSandbox('unknown address')).toMatchObject({matched:false,provider:'sandbox-mock'});
  });
  it('generates deterministic label references without claiming delivery', () => {
    expect(createLabelSandbox('RS-DEMO-1')).toEqual(createLabelSandbox('RS-DEMO-1'));
    expect(createLabelSandbox('RS-DEMO-1')).toMatchObject({provider:'sandbox-mock',downloadUrl:null,delivered:false});
  });
});
