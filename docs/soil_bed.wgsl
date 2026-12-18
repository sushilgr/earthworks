// Signed micrometre heights, packed with a dozer barrier and a dirty bit.
// Alternate bindings for four dispatches per 1/60-second bed update.
override side: u32 = 201u;
@group(0) @binding(0) var<storage,read> source: array<i32>;
@group(0) @binding(1) var<storage,read_write> result: array<i32>;

@compute @workgroup_size(16,16)
fn bed_relax(@builtin(global_invocation_id) p: vec3<u32>) {
    if (p.x >= side || p.y >= side) { return; }
    let k = p.y*side+p.x;
    let a = source[k];
    let ta = a&3;
    let ha = (a-(a&7))/8;
    var total = 0i;
    for (var v = -1i; v <= 1; v++) {
        for (var u = -1i; u <= 1; u++) {
            let i = i32(p.x)+u;
            let j = i32(p.y)+v;
            if ((u==0 && v==0) || i<0 || i>=i32(side) || j<0 || j>=i32(side)) { continue; }
            let b = source[u32(j)*side+u32(i)];
            let tb = b&3;
            if (((a|b)&4)==0 || (ta!=0 && tb!=0 && ta!=tb)) { continue; }
            let delta = (b-(b&7))/8-ha;
            let excess = abs(delta)-select(98000i,138593i,u!=0 && v!=0);
            if (excess>=350) {
                let q = min(8500i,excess/9);
                total += select(q,-q,delta<0);
            }
        }
    }
    result[k] = (a+8*total)|select(0i,4i,total!=0);
}
