# Builds fun/thimbleton-protos/art-diorama.js from the look3d.html kit plus src-diorama/tail.js
import re
import os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'
L = open(D + 'look3d.html').read().split('\n')
chunk = lambda a, b: '\n'.join(L[a - 1:b])
HEAD = """// The toy-diorama look for Hedgerow life (life3d.html). Game rules live in life-game.js;
// this module only draws. The kit (toon materials, ink outlines, painted textures, props, the stump home)
// is shared with look3d.html and copied in by src-diorama/build.py, so edit look3d.html and src-diorama/tail.js, then rebuild.
import * as THREE from 'three';
import { mergeGeometries } from 'three/bgu';
import { COLORS } from './core.js';
const V3 = THREE.Vector3, PI = Math.PI, TAU = PI * 2;
"""
kit = '\n'.join([chunk(55, 69), chunk(85, 92), chunk(114, 253), chunk(255, 420), chunk(567, 619), chunk(622, 624)])
# outlines that also follow InstancedMesh matrices
old = "  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);\n  vec3 n = normalize(normalMatrix * onrm);"
assert old in kit
kit = kit.replace(old, "  vec4 p0 = vec4(position, 1.0); vec3 n0 = onrm;\n#ifdef USE_INSTANCING\n  p0 = instanceMatrix * p0; n0 = mat3(instanceMatrix) * n0;\n#endif\n  vec4 mvPosition = modelViewMatrix * p0;\n  vec3 n = normalize(normalMatrix * n0);")
old = "  lives.forEach(l => freeze(l));\n  return root;"
assert old in kit
kit = kit.replace(old, "  lives.forEach(l => freeze(l));\n  root.userData.frozen = true;\n  return root;")
stump = chunk(627, 812)
assert stump.lstrip().startswith('{') and stump.rstrip().endswith('}')
tail = open(D + 'src-diorama/tail.js').read()
assert '/*STUMP*/' in tail
tail = tail.replace('/*STUMP*/', stump)
open(D + 'art-diorama.js', 'w').write(HEAD + kit + '\n' + tail)
print('ok', len((HEAD + kit + tail).split('\n')), 'lines')
