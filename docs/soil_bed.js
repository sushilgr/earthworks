// Minimal browser-side host for soil_bed.wgsl. The caller owns the device.
// Pass a single 201² Int32Array to step() for a CPU coupled simulation, or
// upload into grid and call encode() to integrate a GPU-resident renderer.
export async function createSoilBed(device, source) {
  const side = 201, count = side * side, bytes = count * 4;
  if (source === undefined) {
    const response = await fetch(new URL("./soil_bed.wgsl", import.meta.url));
    if (!response.ok) throw new Error("Soil shader unavailable");
    source = await response.text();
  }
  const module = device.createShaderModule({code: source, label: "Soil bed"});
  const pipeline = await device.createComputePipelineAsync({
    layout: "auto", compute: {module, entryPoint: "bed_relax"}
  });
  const usage = GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST;
  const grids = [0, 1].map(i => device.createBuffer({size: bytes, usage, label: "Soil " + i}));
  const readback = device.createBuffer({
    size: bytes, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ
  });
  const groups = [0, 1].map(i => device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [0, 1].map(binding => ({binding, resource: {buffer: grids[(binding + i) & 1]}}))
  }));
  let busy = false, closed = false;
  function dispatch(encoder) {
    const pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    for (let i = 0; i < 4; i++) {
      pass.setBindGroup(0, groups[i & 1]);
      pass.dispatchWorkgroups(Math.ceil(side / 16), Math.ceil(side / 16));
    }
    pass.end();
  }
  function available() {
    if (busy || closed) throw new Error(closed ? "Soil bed disposed" : "Readback still in flight");
  }
  const host={
    side, grid: grids[0],
    encode(encoder) { available(); dispatch(encoder); },
    async step(packed, output = new Int32Array(count)) {
      available();
      if (!(packed instanceof Int32Array) || packed.length !== count)
        throw new RangeError("Expected one packed 201 by 201 grid");
      if (!(output instanceof Int32Array) || output.length !== count) throw new RangeError("Invalid bed result buffer");
      busy = true;
      try {
        device.queue.writeBuffer(grids[0], 0, packed);
        const encoder = device.createCommandEncoder();
        dispatch(encoder);
        encoder.copyBufferToBuffer(grids[0], 0, readback, 0, bytes);
        device.queue.submit([encoder.finish()]);
        await readback.mapAsync(GPUMapMode.READ);
        try { output.set(new Int32Array(readback.getMappedRange())); return output; }
        finally { readback.unmap(); }
      } finally { busy = false; }
    },
    destroy() {
      available();
      for (const b of [...grids, readback]) b.destroy();
      closed = true;
    }
  };
  // Compile and exercise the cold pipeline before the first tool contact.
  // A known loose central column must settle while conserving integer volume.
  const spike=new Int32Array(count), k=(count-1)/2;
  spike[k]=420000*8+4;
  const settled=await host.step(spike);
  let total=0;
  for(let i=0;i<count;i++)total+=settled[i]>>3;
  if(total!==420000||settled[k]>=spike[k]||settled[k+1]<=4){
    host.destroy();throw Error("WebGPU soil failed its conservative settling check");
  }
  return host;
}
