// The project-wide building directory is the landing page. Preserve explicit deep links.
export function defaultWorkspaceRoute(hash=''){
 const value=String(hash||'');
 if(!value||value==='#'||value==='#home'||value==='#overview')return '#workspaces';
 return value;
}
