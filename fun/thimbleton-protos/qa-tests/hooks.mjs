export async function resolve(spec, ctx, next) {
  if (spec === 'three') return { url: new URL('./three-shim.mjs', import.meta.url).href, shortCircuit: true };
  if (spec === 'three/bgu') return { url: new URL('./bgu-shim.mjs', import.meta.url).href, shortCircuit: true };
  return next(spec, ctx);
}
