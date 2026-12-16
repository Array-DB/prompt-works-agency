import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localHttpAllowed} from '../src/agency/local-http-policy.js';
const request=(headers={},remoteAddress='127.0.0.1')=>({headers:{host:'127.0.0.1:41557',...headers},socket:{remoteAddress}});
test('local SDK and same-origin browser allowed',()=>{assert.equal(localHttpAllowed(request(),41557),true);assert.equal(localHttpAllowed(request({origin:'http://127.0.0.1:41557','sec-fetch-site':'same-origin'}),41557),true);});
test('foreign host and wrong port rejected',()=>{for(const host of ['example.org:41557','127.0.0.1:9999',undefined])assert.equal(localHttpAllowed(request({host}),41557),false);});
test('foreign and opaque origins rejected',()=>{for(const origin of ['https://example.org','null','http://127.0.0.1:9999'])assert.equal(localHttpAllowed(request({origin}),41557),false);});
test('cross-site metadata and non-loopback peer rejected',()=>{for(const site of ['cross-site','same-site'])assert.equal(localHttpAllowed(request({'sec-fetch-site':site}),41557),false);assert.equal(localHttpAllowed(request({},'192.168.1.1'),41557),false);});
