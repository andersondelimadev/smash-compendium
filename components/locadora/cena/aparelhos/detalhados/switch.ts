import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";
/** Nintendo Switch na base: tablet com tela escura, Joy-Con azul e vermelho e dock preto. Metros. */
export function criarSwitch() {
  const g = new THREE.Group(); g.name = 'Switch';
  const dock = 0x1c1c20;
  const dockWhite = 0xe8e8e6;
  const body = 0x232327;
  const screen = 0x050709;
  const blue = 0x1ec6e6;
  const red = 0xf0393f;
  const stick = 0x1a1a1d;
  // dock
  g.add(rbox(0.2, 0.11, 0.028, 0.006, dock, 0, 0.055, -0.03, 5));
  g.add(rbox(0.205, 0.02, 0.085, 0.006, dock, 0, 0.01, 0, 5));
  g.add(rbox(0.12, 0.003, 0.02, 0.0015, dockWhite, 0, 0.0205, 0.02));
  // tablet (em pé, na frente do dock)
  const t = new THREE.Group(); t.position.set(0, 0.062, -0.012);
  t.add(rbox(0.173, 0.1, 0.012, 0.005, body, 0, 0, 0, 4));
  t.add(rbox(0.157, 0.088, 0.0022, 0.002, screen, 0, 0, 0.0068));
  g.add(t);
  // Joy-Con
  for (const [sx, mat] of [[-1, blue], [1, red]] as Array<[number, number]>) {
    const x = sx * (0.0865 + 0.0095);
    t.add(rbox(0.019, 0.101, 0.014, 0.0065, mat, x, 0, 0, 5));
    t.add(cyl(0.0058, 0.0058, 0.004, stick, x, sx < 0 ? 0.027 : -0.012, 0.009, 16).rotateX(Math.PI / 2));
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      t.add(cyl(0.0025, 0.0025, 0.002, stick, x + Math.cos(a) * 0.0065, (sx < 0 ? -0.016 : 0.025) + Math.sin(a) * 0.0065, 0.0085, 10).rotateX(Math.PI / 2));
    }
  }
  return g;
}
