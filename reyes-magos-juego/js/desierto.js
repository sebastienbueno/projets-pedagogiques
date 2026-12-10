// Piezas comunes a los niveles del desierto.
import * as THREE from 'three';

// Suelo: arena sacada del propio cielo, con manchas suaves de luz para que no se vea repetida.
export function crearSuelo(tex) {
  tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping; tex.repeat.set(30, 30); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const g = new THREE.PlaneGeometry(340, 340, 56, 56), pos = g.attributes.position, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const v = 1.06 + 0.10 * Math.sin(x * 0.045 + Math.sin(y * 0.03) * 2) + 0.07 * Math.sin(y * 0.07 + x * 0.02) + 0.05 * Math.sin((x - y) * 0.13);
    col[i * 3] = v; col[i * 3 + 1] = v * 0.99; col[i * 3 + 2] = v * 0.96;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true })); m.rotation.x = -Math.PI / 2; return m;
}

export function texturaEstrella() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const d = g.createRadialGradient(128, 128, 2, 128, 128, 126);
  d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(0.12, 'rgba(255,240,190,0.95)'); d.addColorStop(0.4, 'rgba(255,210,110,0.3)'); d.addColorStop(1, 'rgba(255,200,90,0)');
  g.fillStyle = d; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(255,250,225,0.95)';
  for (let i = 0; i < 4; i++) { g.save(); g.translate(128, 128); g.rotate(i * Math.PI / 4); const l = i % 2 ? 70 : 126;
    g.beginPath(); g.moveTo(-l, 0); g.lineTo(0, -5); g.lineTo(l, 0); g.lineTo(0, 5); g.fill(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
