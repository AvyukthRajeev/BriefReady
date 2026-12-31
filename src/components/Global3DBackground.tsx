import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import * as THREE from 'three';

interface FloatingItem {
  mesh: THREE.Object3D;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  baseScale: number;
  floatSpeed: number;
  floatAmp: number;
  rotSpeed: THREE.Vector3;
  phase: number;
  behavior: 'repel' | 'attract' | 'tilt';
  wobbleAmp: number;
  wobblePhase: number;
}

export function Global3DBackground() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { pathname } = useLocation();
  const intensityRef = useRef(1);

  // Adapt visual intensity per route without re-initializing WebGL
  useEffect(() => {
    if (pathname === '/') {
      intensityRef.current = 1.0;
    } else if (pathname.startsWith('/workspace')) {
      intensityRef.current = 0.52;
    } else if (pathname.startsWith('/intake')) {
      intensityRef.current = 0.65;
    } else {
      intensityRef.current = 0.6;
    }
  }, [pathname]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const isMobile = window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobile,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      // WebGL unavailable — graceful CSS fallback already present
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      48,
      window.innerWidth / window.innerHeight,
      0.1,
      60,
    );
    camera.position.z = 11;

    // Deep Abyss Purple + Royal Purple + Acid Lime studio lighting
    const ambientLight = new THREE.AmbientLight(0x120324, 2.0);
    scene.add(ambientLight);

    // Snowy Grey key directional light for crisp facet highlights & soft shadows
    const keyLight = new THREE.DirectionalLight(0xf4f6f9, 2.0);
    keyLight.position.set(6, 8, 9);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    scene.add(keyLight);

    const violetLight = new THREE.PointLight(0x3d0b63, 62, 38);
    violetLight.position.set(7, 5, 6);
    scene.add(violetLight);

    const cyanLight = new THREE.PointLight(0xd4ff00, 32, 32);
    cyanLight.position.set(-7, -4, 5);
    scene.add(cyanLight);

    const cursorLight = new THREE.PointLight(0xd4ff00, 22, 22);
    cursorLight.position.set(0, 0, 6);
    scene.add(cursorLight);

    // Procedural studio environment reflection so transparent glass catches crisp specular highlights
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x120324);
    const stripGeo = new THREE.PlaneGeometry(16, 4);
    const violetStrip = new THREE.Mesh(
      stripGeo,
      new THREE.MeshBasicMaterial({ color: 0x3d0b63, side: THREE.DoubleSide }),
    );
    violetStrip.position.set(8, 7, -6);
    violetStrip.lookAt(0, 0, 0);
    const cyanStrip = new THREE.Mesh(
      stripGeo,
      new THREE.MeshBasicMaterial({ color: 0xd4ff00, side: THREE.DoubleSide }),
    );
    cyanStrip.position.set(-8, -6, 6);
    cyanStrip.lookAt(0, 0, 0);
    const snowyStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 1.5),
      new THREE.MeshBasicMaterial({ color: 0xf4f6f9, side: THREE.DoubleSide }),
    );
    snowyStrip.position.set(0, 9, 4);
    snowyStrip.lookAt(0, 0, 0);
    envScene.add(violetStrip, cyanStrip, snowyStrip);
    const envMapRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envMapRT.texture;
    pmrem.dispose();
    stripGeo.dispose();
    snowyStrip.geometry.dispose();

    // Procedural subtle glass micro-facet texture
    const texCanvas = document.createElement('canvas');
    texCanvas.width = 128;
    texCanvas.height = 128;
    const tctx = texCanvas.getContext('2d');
    if (tctx) {
      const grad = tctx.createLinearGradient(0, 0, 128, 128);
      grad.addColorStop(0, '#0a0a0a');
      grad.addColorStop(0.5, '#2a2a2a');
      grad.addColorStop(1, '#121212');
      tctx.fillStyle = grad;
      tctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 180; i++) {
        tctx.fillStyle = `rgba(255,255,255,${(i % 5) * 0.015})`;
        tctx.fillRect((i * 37) % 128, (i * 53) % 128, 2, 16);
      }
    }
    const glassTex = new THREE.CanvasTexture(texCanvas);
    glassTex.wrapS = THREE.RepeatWrapping;
    glassTex.wrapT = THREE.RepeatWrapping;

    // Reusable high-refraction Royal Purple & Acid Lime glass materials (zero color drop)
    const violetGlass = new THREE.MeshPhysicalMaterial({
      color: 0x3d0b63,
      emissive: 0x1f083b,
      emissiveIntensity: 0.58,
      attenuationColor: new THREE.Color(0x3d0b63),
      attenuationDistance: 2.2,
      metalness: 0.08,
      roughness: 0.06,
      roughnessMap: glassTex,
      bumpMap: glassTex,
      bumpScale: 0.015,
      transmission: 0.86,
      transparent: true,
      opacity: 0.88,
      thickness: 2.4,
      ior: 1.54,
      envMapIntensity: 1.5,
      reflectivity: 1.0,
      specularIntensity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
    });

    const cyanGlass = new THREE.MeshPhysicalMaterial({
      color: 0x9ec900,
      emissive: 0x455c00,
      emissiveIntensity: 0.44,
      attenuationColor: new THREE.Color(0xd4ff00),
      attenuationDistance: 2.5,
      metalness: 0.1,
      roughness: 0.05,
      roughnessMap: glassTex,
      bumpMap: glassTex,
      bumpScale: 0.015,
      transmission: 0.88,
      transparent: true,
      opacity: 0.82,
      thickness: 2.1,
      ior: 1.54,
      envMapIntensity: 1.5,
      reflectivity: 1.0,
      specularIntensity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
    });

    const edgeVioletMat = new THREE.LineBasicMaterial({
      color: 0xf4f6f9,
      transparent: true,
      opacity: 0.44,
    });

    const edgeCyanMat = new THREE.LineBasicMaterial({
      color: 0xd4ff00,
      transparent: true,
      opacity: 0.68,
    });

    const items: FloatingItem[] = [];

    function addCrystal(
      geometry: THREE.BufferGeometry,
      mat: THREE.Material,
      edgeMat: THREE.LineBasicMaterial,
      pos: [number, number, number],
      scale: number,
      behavior: FloatingItem['behavior'],
      phase: number,
    ) {
      const group = new THREE.Group();
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geometry),
        edgeMat,
      );
      group.add(mesh, edges);
      group.position.set(pos[0], pos[1], pos[2]);
      group.scale.setScalar(scale);
      group.rotation.set(phase, phase * 1.3, phase * 0.6);
      scene.add(group);

      items.push({
        mesh: group,
        basePos: new THREE.Vector3(pos[0], pos[1], pos[2]),
        baseRot: group.rotation.clone(),
        baseScale: scale,
        floatSpeed: 0.35 + (phase % 0.45),
        floatAmp: 0.22 + (phase % 0.2),
        rotSpeed: new THREE.Vector3(
          0.08 + (phase % 0.08),
          0.11 + (phase % 0.1),
          0.05,
        ),
        phase,
        behavior,
        wobbleAmp: 0,
        wobblePhase: phase * 2.1,
      });
    }

    // FOREGROUND: Larger crystals framing the outer edges (keep center clean)
    const octGeo = new THREE.OctahedronGeometry(1.1, 0);
    const icoGeo = new THREE.IcosahedronGeometry(0.95, 0);
    const tetraGeo = new THREE.TetrahedronGeometry(0.75, 0);
    const ribbonGeo = new THREE.TorusKnotGeometry(1.4, 0.16, 64, 12, 2, 3);

    addCrystal(octGeo, violetGlass, edgeCyanMat, [-7.2, 2.8, 1.2], 1.75, 'repel', 0.4);
    addCrystal(icoGeo, cyanGlass, edgeVioletMat, [7.4, -2.5, 1.0], 1.65, 'tilt', 1.2);
    addCrystal(octGeo, cyanGlass, edgeCyanMat, [6.8, 3.2, -0.5], 1.4, 'attract', 2.1);

    // MIDGROUND: Liquid glass ribbons
    const ribbonA = new THREE.Mesh(ribbonGeo, violetGlass);
    ribbonA.castShadow = true;
    ribbonA.receiveShadow = true;
    ribbonA.position.set(-5.8, -3.1, -1.8);
    ribbonA.scale.setScalar(1.25);
    scene.add(ribbonA);
    items.push({
      mesh: ribbonA,
      basePos: ribbonA.position.clone(),
      baseRot: ribbonA.rotation.clone(),
      baseScale: 1.25,
      floatSpeed: 0.28,
      floatAmp: 0.3,
      rotSpeed: new THREE.Vector3(0.06, 0.1, 0.04),
      phase: 0.9,
      behavior: 'tilt',
      wobbleAmp: 0,
      wobblePhase: 1.8,
    });

    if (!isMobile) {
      const ribbonB = new THREE.Mesh(ribbonGeo, cyanGlass);
      ribbonB.position.set(5.4, 0.4, -2.8);
      ribbonB.scale.setScalar(0.7);
      scene.add(ribbonB);
      items.push({
        mesh: ribbonB,
        basePos: ribbonB.position.clone(),
        baseRot: ribbonB.rotation.clone(),
        baseScale: 0.7,
        floatSpeed: 0.24,
        floatAmp: 0.26,
        rotSpeed: new THREE.Vector3(-0.05, 0.08, 0.06),
        phase: 2.6,
        behavior: 'repel',
        wobbleAmp: 0,
        wobblePhase: 4.2,
      });
    }

    // BACKGROUND: Smaller floating glass fragments
    const fragmentPositions: Array<[number, number, number]> = isMobile
      ? [
          [-3.8, 3.6, -3.5],
          [3.6, -3.8, -4.0],
        ]
      : [
          [-4.2, 4.1, -3.2],
          [-2.8, -4.2, -4.0],
          [2.9, 4.0, -3.6],
          [4.4, -4.0, -3.5],
          [-8.4, -0.6, -2.2],
          [8.6, 1.1, -2.5],
        ];

    fragmentPositions.forEach((p, idx) => {
      addCrystal(
        tetraGeo,
        idx % 2 === 0 ? cyanGlass : violetGlass,
        idx % 2 === 0 ? edgeCyanMat : edgeVioletMat,
        p,
        0.55 + (idx % 3) * 0.15,
        idx % 2 === 0 ? 'repel' : 'attract',
        idx * 1.15,
      );
    });

    // Cursor tracking with smooth inertia + velocity for organic crystal wobble
    const pointerTarget = new THREE.Vector2(0, 0);
    const prevPointerTarget = new THREE.Vector2(0, 0);
    const pointerSmooth = new THREE.Vector2(0, 0);
    let pointerEnergy = 0;

    function onPointerMove(e: PointerEvent) {
      pointerTarget.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerTarget.y = -(e.clientY / window.innerHeight) * 2 + 1;
    }

    function onResize() {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    }

    let isVisible = true;
    function onVisibilityChange() {
      isVisible = !document.hidden;
    }

    // Scroll-linked color morphing (Acid Lime -> Royal Purple glow as user scrolls)
    const colorAmethyst = new THREE.Color(0xd4ff00);
    const colorCyan = new THREE.Color(0x9b51e0);
    let scrollTarget = 0;
    let scrollSmooth = 0;
    function onScroll() {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      scrollTarget = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    }

    if (!isMobile && !prefersReducedMotion) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('scroll', onScroll, { passive: true });
    }
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    let rafId = 0;
    const clock = new THREE.Clock();

    function animate() {
      rafId = requestAnimationFrame(animate);
      if (!isVisible) return;

      const t = clock.getElapsedTime();
      const pointerDelta = pointerTarget.distanceTo(prevPointerTarget);
      prevPointerTarget.copy(pointerTarget);
      pointerEnergy = pointerEnergy * 0.86 + Math.min(pointerDelta, 0.14) * 0.28;

      pointerSmooth.lerp(pointerTarget, 0.045);
      scrollSmooth += (scrollTarget - scrollSmooth) * 0.06;

      // Update virtual cursor light position & scroll-linked color shift
      cursorLight.position.x = pointerSmooth.x * 8;
      cursorLight.position.y = pointerSmooth.y * 5;
      cursorLight.color.lerpColors(colorAmethyst, colorCyan, scrollSmooth);

      const intensity = intensityRef.current;
      renderer.domElement.style.opacity = String(intensity);

      items.forEach((item) => {
        const speedMult = prefersReducedMotion ? 0.15 : 1;
        const floatY = Math.sin(t * item.floatSpeed * speedMult + item.phase) * item.floatAmp;
        const floatX = Math.cos(t * item.floatSpeed * 0.7 * speedMult + item.phase) * (item.floatAmp * 0.45);

        let dx = 0;
        let dy = 0;
        let tiltX = 0;
        let tiltY = 0;

        if (!isMobile && !prefersReducedMotion) {
          const objNdcX = item.basePos.x / 9;
          const objNdcY = item.basePos.y / 5;
          const dist = Math.hypot(pointerSmooth.x - objNdcX, pointerSmooth.y - objNdcY);
          const influence = Math.max(0, 1 - dist / 1.45);

          if (influence > 0 && pointerEnergy > 0.002) {
            item.wobbleAmp = Math.min(0.11, item.wobbleAmp + influence * pointerEnergy * 1.15);
          }

          if (item.behavior === 'repel') {
            dx = (objNdcX - pointerSmooth.x) * influence * 0.55;
            dy = (objNdcY - pointerSmooth.y) * influence * 0.55;
          } else if (item.behavior === 'attract') {
            dx = (pointerSmooth.x - objNdcX) * influence * 0.35;
            dy = (pointerSmooth.y - objNdcY) * influence * 0.35;
          }
          tiltX = pointerSmooth.y * influence * 0.32;
          tiltY = pointerSmooth.x * influence * 0.32;
        }

        // Subtle weighted crystal shimmer/sway when cursor passes nearby (no rubbery stretch)
        item.wobbleAmp *= 0.945;
        item.wobblePhase += 0.085;
        const wobblePosX = Math.sin(item.wobblePhase) * item.wobbleAmp * 0.12;
        const wobblePosY = Math.cos(item.wobblePhase * 1.1) * item.wobbleAmp * 0.12;
        const wobbleRotX = Math.sin(item.wobblePhase * 1.15) * item.wobbleAmp * 0.16;
        const wobbleRotZ = Math.cos(item.wobblePhase * 0.9) * item.wobbleAmp * 0.14;

        item.mesh.position.x += (item.basePos.x + floatX + dx + wobblePosX - item.mesh.position.x) * 0.055;
        item.mesh.position.y += (item.basePos.y + floatY + dy + wobblePosY - item.mesh.position.y) * 0.055;

        item.mesh.rotation.x = item.baseRot.x + t * item.rotSpeed.x * speedMult + tiltX + wobbleRotX + scrollSmooth * 0.35;
        item.mesh.rotation.y = item.baseRot.y + t * item.rotSpeed.y * speedMult + tiltY + scrollSmooth * 0.5;
        item.mesh.rotation.z = item.baseRot.z + t * item.rotSpeed.z * speedMult + wobbleRotZ;
        item.mesh.scale.setScalar(item.baseScale);
      });

      renderer.render(scene, camera);
    }

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.dispose();
      envMapRT.dispose();
      glassTex.dispose();
      octGeo.dispose();
      icoGeo.dispose();
      tetraGeo.dispose();
      ribbonGeo.dispose();
      violetGlass.dispose();
      cyanGlass.dispose();
      edgeVioletMat.dispose();
      edgeCyanMat.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-opacity duration-500"
    />
  );
}
