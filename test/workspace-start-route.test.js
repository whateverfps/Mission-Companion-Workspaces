import test from 'node:test';import assert from 'node:assert/strict';import {defaultWorkspaceRoute} from '../src/workspace-start-route.js';
test('new launch opens building portfolio',()=>{for(const value of ['', '#', '#home', '#overview'])assert.equal(defaultWorkspaceRoute(value),'#workspaces')});
test('deep links and Chief navigation remain intact',()=>{for(const value of ['#workspaces','#workspaces/building-61/schedule','#workspaces/building-61/rfis/open','#chief','#settings'])assert.equal(defaultWorkspaceRoute(value),value)});
