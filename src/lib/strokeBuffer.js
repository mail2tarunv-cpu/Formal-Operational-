// Keep canvas history synchronous. React state mirrors this buffer for controls and draft storage.
export function createStrokeBuffer(initial={strokes:[],redo:[]}){
 let strokes=initial.strokes||[],redo=initial.redo||[],active=null;
 return {
  get active(){return active},
  snapshot:()=>({strokes,redo}),
  visible:()=>active?[...strokes,active]:strokes,
  begin(stroke){active=stroke},
  add(point){if(!active)return;const last=active.points.at(-1);if(!last||last[0]!==point[0]||last[1]!==point[1])active.points.push(point)},
  finish(){if(!active)return false;strokes=[...strokes,active];active=null;redo=[];return true},
  undo(){if(!strokes.length||active)return false;redo=[...redo,strokes.at(-1)];strokes=strokes.slice(0,-1);return true},
  redo(){if(!redo.length||active)return false;strokes=[...strokes,redo.at(-1)];redo=redo.slice(0,-1);return true},
  clear(){active=null;strokes=[];redo=[]}
 };
}
// At most one paint per animation frame. A synchronous flush invalidates queued paints.
export function createFramePainter(paint,requestFrame,cancelFrame){
 let pending=null,generation=0;
 const cancel=()=>{generation++;if(pending!==null){cancelFrame(pending);pending=null}};
 return {
  schedule(){if(pending!==null)return;const token=++generation;pending=requestFrame(()=>{if(token!==generation)return;pending=null;paint()})},
  cancel,
  flush(){cancel();paint()}
 };
}
