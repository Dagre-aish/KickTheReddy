import Matter from 'matter-js';
import type { CharacterImages, Expression, LimbKey } from './characterConfig';

export interface RagdollLimb {
  key: LimbKey;
  body: Matter.Body;
  width: number;
  height: number;
  isCircle?: boolean;
  radius?: number;
}

export interface RagdollRig {
  composite: Matter.Composite;
  limbs: RagdollLimb[];
  head: Matter.Body;
  torso: Matter.Body;
  allBodies: Matter.Body[];
}

export function createRagdoll(x: number, y: number, scale = 1): RagdollRig {
  const group = Matter.Body.nextGroup(true);
  const common = {
    collisionFilter: { group },
    friction: 0.5,
    restitution: 0.25,
    frictionAir: 0.012,
    density: 0.002,
  };

  const headRadius = 46 * scale;
  const torsoW = 64 * scale;
  const torsoH = 78 * scale;
  const upperArmW = 28 * scale;
  const upperArmH = 32 * scale;
  const lowerArmW = 30 * scale;
  const lowerArmH = 34 * scale;
  const thighW = 34 * scale;
  const thighH = 30 * scale;
  const shinW = 38 * scale;
  const shinH = 28 * scale;

  const head = Matter.Bodies.circle(x, y - 78 * scale, headRadius, {
    ...common,
    label: 'ragdoll:head',
  });

  const torso = Matter.Bodies.rectangle(x, y, torsoW, torsoH, {
    ...common,
    chamfer: { radius: 14 * scale },
    label: 'ragdoll:torso',
  });

  const upperArmL = Matter.Bodies.rectangle(x - 42 * scale, y - 14 * scale, upperArmW, upperArmH, {
    ...common,
    chamfer: { radius: 8 * scale },
    label: 'ragdoll:upperArmL',
  });
  const lowerArmL = Matter.Bodies.rectangle(x - 46 * scale, y + 18 * scale, lowerArmW, lowerArmH, {
    ...common,
    chamfer: { radius: 8 * scale },
    label: 'ragdoll:lowerArmL',
  });

  const upperArmR = Matter.Bodies.rectangle(x + 42 * scale, y - 14 * scale, upperArmW, upperArmH, {
    ...common,
    chamfer: { radius: 8 * scale },
    label: 'ragdoll:upperArmR',
  });
  const lowerArmR = Matter.Bodies.rectangle(x + 46 * scale, y + 18 * scale, lowerArmW, lowerArmH, {
    ...common,
    chamfer: { radius: 8 * scale },
    label: 'ragdoll:lowerArmR',
  });

  const thighL = Matter.Bodies.rectangle(x - 20 * scale, y + 52 * scale, thighW, thighH, {
    ...common,
    chamfer: { radius: 8 * scale },
    label: 'ragdoll:thighL',
  });
  const shinL = Matter.Bodies.rectangle(x - 24 * scale, y + 80 * scale, shinW, shinH, {
    ...common,
    chamfer: { radius: 8 * scale },
    label: 'ragdoll:shinL',
  });

  const thighR = Matter.Bodies.rectangle(x + 20 * scale, y + 52 * scale, thighW, thighH, {
    ...common,
    chamfer: { radius: 8 * scale },
    label: 'ragdoll:thighR',
  });
  const shinR = Matter.Bodies.rectangle(x + 24 * scale, y + 80 * scale, shinW, shinH, {
    ...common,
    chamfer: { radius: 8 * scale },
    label: 'ragdoll:shinR',
  });

  const jointOpts = { stiffness: 0.72, damping: 0.12, render: { visible: false } };

  const constraints = [
    // Neck
    Matter.Constraint.create({
      bodyA: head,
      pointA: { x: 0, y: headRadius * 0.85 },
      bodyB: torso,
      pointB: { x: 0, y: -torsoH * 0.48 },
      length: 4 * scale,
      ...jointOpts,
    }),
    // Left Shoulder & Elbow
    Matter.Constraint.create({
      bodyA: torso,
      pointA: { x: -torsoW * 0.46, y: -torsoH * 0.36 },
      bodyB: upperArmL,
      pointB: { x: 0, y: -upperArmH * 0.4 },
      length: 2 * scale,
      ...jointOpts,
    }),
    Matter.Constraint.create({
      bodyA: upperArmL,
      pointA: { x: 0, y: upperArmH * 0.42 },
      bodyB: lowerArmL,
      pointB: { x: 0, y: -lowerArmH * 0.42 },
      length: 2 * scale,
      ...jointOpts,
    }),
    // Right Shoulder & Elbow
    Matter.Constraint.create({
      bodyA: torso,
      pointA: { x: torsoW * 0.46, y: -torsoH * 0.36 },
      bodyB: upperArmR,
      pointB: { x: 0, y: -upperArmH * 0.4 },
      length: 2 * scale,
      ...jointOpts,
    }),
    Matter.Constraint.create({
      bodyA: upperArmR,
      pointA: { x: 0, y: upperArmH * 0.42 },
      bodyB: lowerArmR,
      pointB: { x: 0, y: -lowerArmH * 0.42 },
      length: 2 * scale,
      ...jointOpts,
    }),
    // Left Hip & Knee
    Matter.Constraint.create({
      bodyA: torso,
      pointA: { x: -torsoW * 0.28, y: torsoH * 0.45 },
      bodyB: thighL,
      pointB: { x: 0, y: -thighH * 0.42 },
      length: 2 * scale,
      ...jointOpts,
    }),
    Matter.Constraint.create({
      bodyA: thighL,
      pointA: { x: 0, y: thighH * 0.42 },
      bodyB: shinL,
      pointB: { x: 0, y: -shinH * 0.42 },
      length: 2 * scale,
      ...jointOpts,
    }),
    // Right Hip & Knee
    Matter.Constraint.create({
      bodyA: torso,
      pointA: { x: torsoW * 0.28, y: torsoH * 0.45 },
      bodyB: thighR,
      pointB: { x: 0, y: -thighH * 0.42 },
      length: 2 * scale,
      ...jointOpts,
    }),
    Matter.Constraint.create({
      bodyA: thighR,
      pointA: { x: 0, y: thighH * 0.42 },
      bodyB: shinR,
      pointB: { x: 0, y: -shinH * 0.42 },
      length: 2 * scale,
      ...jointOpts,
    }),
  ];

  const limbs: RagdollLimb[] = [
    { key: 'thighL', body: thighL, width: thighW, height: thighH },
    { key: 'shinL', body: shinL, width: shinW, height: shinH },
    { key: 'thighR', body: thighR, width: thighW, height: thighH },
    { key: 'shinR', body: shinR, width: shinW, height: shinH },
    { key: 'upperArmL', body: upperArmL, width: upperArmW, height: upperArmH },
    { key: 'lowerArmL', body: lowerArmL, width: lowerArmW, height: lowerArmH },
    { key: 'torso', body: torso, width: torsoW, height: torsoH },
    { key: 'upperArmR', body: upperArmR, width: upperArmW, height: upperArmH },
    { key: 'lowerArmR', body: lowerArmR, width: lowerArmW, height: lowerArmH },
    { key: 'head', body: head, width: headRadius * 2, height: headRadius * 2, isCircle: true, radius: headRadius },
  ];

  const allBodies = limbs.map((l) => l.body);
  const composite = Matter.Composite.create({ label: 'Ragdoll' });
  Matter.Composite.add(composite, [...allBodies, ...constraints]);

  return { composite, limbs, head, torso, allBodies };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke: string,
): void {
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function drawPlaceholderFace(ctx: CanvasRenderingContext2D, r: number, expr: Expression): void {
  // Eyes
  ctx.fillStyle = '#18181b';
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 2.4;

  if (expr === 'hit') {
    // > < eyes
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, -r * 0.22);
    ctx.lineTo(-r * 0.18, -r * 0.08);
    ctx.lineTo(-r * 0.42, r * 0.06);
    ctx.moveTo(r * 0.42, -r * 0.22);
    ctx.lineTo(r * 0.18, -r * 0.08);
    ctx.lineTo(r * 0.42, r * 0.06);
    ctx.stroke();

    // Ouch mouth
    ctx.beginPath();
    ctx.ellipse(0, r * 0.34, r * 0.2, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'dizzy') {
    // X X eyes
    const drawX = (cx: number, cy: number, s: number) => {
      ctx.beginPath();
      ctx.moveTo(cx - s, cy - s);
      ctx.lineTo(cx + s, cy + s);
      ctx.moveTo(cx + s, cy - s);
      ctx.lineTo(cx - s, cy + s);
      ctx.stroke();
    };
    drawX(-r * 0.32, -r * 0.1, r * 0.14);
    drawX(r * 0.32, -r * 0.1, r * 0.14);

    // Wavy mouth
    ctx.beginPath();
    ctx.moveTo(-r * 0.28, r * 0.34);
    ctx.quadraticCurveTo(-r * 0.1, r * 0.2, 0, r * 0.34);
    ctx.quadraticCurveTo(r * 0.1, r * 0.48, r * 0.28, r * 0.34);
    ctx.stroke();
  } else {
    // Normal eyes
    ctx.beginPath();
    ctx.arc(-r * 0.3, -r * 0.1, r * 0.11, 0, Math.PI * 2);
    ctx.arc(r * 0.3, -r * 0.1, r * 0.11, 0, Math.PI * 2);
    ctx.fill();

    // Smile
    ctx.beginPath();
    ctx.arc(0, r * 0.2, r * 0.26, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
}

export function renderRagdoll(
  ctx: CanvasRenderingContext2D,
  rig: RagdollRig,
  images: CharacterImages,
  expression: Expression,
  hitFlash: number,
  frozenAmount = 0,
): void {
  // If user provided a single full-body PNG without split parts, draw it centered on the torso
  const hasSplitParts = Object.keys(images.parts).length > 0;
  if (!hasSplitParts && images.fullBody) {
    const img = images.fullBody;
    const aspect = img.width / Math.max(1, img.height);
    const targetH = 220;
    const targetW = targetH * aspect;

    ctx.save();
    ctx.translate(rig.torso.position.x, rig.torso.position.y + 12);
    ctx.rotate(rig.torso.angle);
    ctx.drawImage(img, -targetW / 2, -targetH / 2, targetW, targetH);
    if (hitFlash > 0.05) {
      ctx.globalAlpha = hitFlash * 0.45;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(targetW, targetH) * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  for (const limb of rig.limbs) {
    const { body, key, width, height, isCircle, radius } = limb;
    ctx.save();
    ctx.translate(body.position.x, body.position.y);
    ctx.rotate(body.angle);

    let customImg = images.parts[key];
    if (key === 'head') {
      if (expression === 'hit' && images.headHit) customImg = images.headHit;
      else if (expression === 'dizzy' && images.headDizzy) customImg = images.headDizzy;
    }

    if (customImg) {
      const drawW = isCircle && radius ? radius * 2.5 : width * 1.22;
      const drawH = drawW * (customImg.height / Math.max(1, customImg.width));
      const yOffset = key === 'head' ? -drawH * 0.1 : 0;

      // 2.5D soft drop shadow onto the back wall so limbs pop with depth
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetX = 6;
      ctx.shadowOffsetY = 8;
      ctx.drawImage(customImg, -drawW / 2, -drawH / 2 + yOffset, drawW, drawH);
      ctx.restore();

      if (hitFlash > 0.15) {
        ctx.globalAlpha = hitFlash * 0.3;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(drawW, drawH) * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      if (frozenAmount > 0.05) {
        ctx.globalAlpha = Math.min(0.45, frozenAmount * 0.45);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(drawW, drawH) * 0.44, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      if (key === 'head' && expression === 'dizzy') {
        const t = performance.now() * 0.006;
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 16px system-ui';
        ctx.textAlign = 'center';
        for (let i = 0; i < 3; i++) {
          const a = t + (i * Math.PI * 2) / 3;
          ctx.fillText('★', Math.cos(a) * 28, -drawH * 0.45 + Math.sin(a) * 8);
        }
      }
    } else if (isCircle && radius) {
      // Built-in placeholder head
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fillStyle = hitFlash > 0.2 ? '#fca5a5' : '#fde68a';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#d97706';
      ctx.stroke();

      // Antenna / tuft so it feels like an original bot-dummy
      ctx.beginPath();
      ctx.moveTo(0, -radius);
      ctx.lineTo(0, -radius - 10);
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -radius - 12, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ff4500';
      ctx.fill();

      drawPlaceholderFace(ctx, radius, expression);
    } else {
      // Built-in placeholder limbs
      const isTorso = key === 'torso';
      const isUpper = key.startsWith('upper') || key.startsWith('thigh');
      const fill = isTorso
        ? '#3b82f6'
        : isUpper
          ? '#60a5fa'
          : '#93c5fd';
      const stroke = '#1d4ed8';
      drawRoundedRect(ctx, width, height, Math.min(width, height) * 0.35, fill, stroke);

      if (isTorso) {
        // Reddit-orange core badge on chest
        ctx.beginPath();
        ctx.arc(0, -4, 9, 0, Math.PI * 2);
        ctx.fillStyle = '#ff4500';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}
