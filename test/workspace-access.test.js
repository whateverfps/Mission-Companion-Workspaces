import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const load = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');
for(const file of ['index.html','owner-command.html','owner-briefing.html']){
  test(file+' defers all application scripts until the login opens the template',()=>{
    const html=load(file);
    const shell=html.replace(/<template id="workspace-content"[\s\S]*?<\/template>/,'');
    assert.match(shell,/id="workspace-login" hidden/);
    assert.equal((shell.match(/<script\b/g)||[]).length,1);
    assert.match(shell,/src="\.\/src\/workspace-access\.js\?v=/);
    assert.doesNotMatch(shell,/project-data\/|project-documents\/|<iframe|<header|id="app"/);
    assert.match(html,/<template id="workspace-content"[\s\S]*<script type="module"/);
  });
}
test('all three app headers offer a lock action',()=>{
  for(const f of ['src/project-shell.js','src/owner-command.js','owner-briefing.html']){
    assert.match(load(f),/data-lock-workspace/);
  }
});
test('the shared login configuration contains only a salt and verifier',()=>{
  const config=load('src/workspace-key.js').replace(/^\/\/.*$/gm,'').trim();
  assert.match(config,/^export const salt = "[a-f0-9]{40}";\s*export const digest = "[a-f0-9]{64}";$/);
});
