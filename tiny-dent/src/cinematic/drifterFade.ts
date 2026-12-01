import { Mesh, type Material, type Object3D } from 'three'

/** Fade the assembled character while keeping the helmet shell in front of its recessed face. */
export function createDrifterFade(root: Object3D) {
  const materials = new Set<Material>()
  root.traverse(node => {
    if (node instanceof Mesh) for (const material of Array.isArray(node.material) ? node.material : [node.material]) materials.add(material)
  })
  const originals = [...materials].map(material => ({ material, opacity: material.opacity,
    transparent: material.transparent, depthWrite: material.depthWrite }))
  return (opacity: number) => {
    for (const original of originals) {
      const material = original.material, transparent = original.transparent || opacity < 1
      if (material.transparent !== transparent) { material.transparent = transparent; material.needsUpdate = true }
      material.opacity = original.opacity * opacity
      material.depthWrite = original.depthWrite
    }
  }
}
