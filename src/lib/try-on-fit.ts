export type FaceLandmark = {
  x: number;
  y: number;
  z?: number;
};

export type FramePose = {
  x: number;
  y: number;
  width: number;
  roll: number;
  yaw: number;
  pitch: number;
  eyeDistance: number;
  faceWidth: number;
  leftEye: { x: number; y: number };
  rightEye: { x: number; y: number };
  bridge: { x: number; y: number };
};

export type FrameViewport = {
  width: number;
  height: number;
};

export type FramePoint = {
  x: number;
  y: number;
};

export type FrameRect = FrameViewport & {
  left: number;
  top: number;
};

export type PreviewMappingOptions = {
  fit?: "cover" | "contain";
  objectPositionX?: number;
  objectPositionY?: number;
  objectPositionXOffset?: number;
  objectPositionYOffset?: number;
};

export type FaceTransformMatrix = {
  rows: number;
  columns: number;
  data: readonly number[];
};

export const FRAME_MODEL_DIMENSIONS = {
  frontWidth: 2.24,
  lensCenterSeparation: 1.24,
  bridgeAnchorY: 0.2,
} as const;

export function hasUsablePhotoSize(width: number, height: number) {
  return Number.isFinite(width) && Number.isFinite(height) && width >= 160 && height >= 160;
}

export function viewportToLocal(point: FramePoint, rect: FrameRect): FramePoint {
  return { x: point.x - rect.left, y: point.y - rect.top };
}

export function localToViewport(point: FramePoint, rect: FrameRect): FramePoint {
  return { x: point.x + rect.left, y: point.y + rect.top };
}

function parsePositionToken(token: string, axis: "x" | "y") {
  if (token === "center") return { fraction: 0.5, offset: 0 };
  if (token === (axis === "x" ? "left" : "top")) return { fraction: 0, offset: 0 };
  if (token === (axis === "x" ? "right" : "bottom")) return { fraction: 1, offset: 0 };
  if (token.endsWith("%")) {
    const percent = Number.parseFloat(token);
    if (Number.isFinite(percent)) return { fraction: percent / 100, offset: 0 };
  }
  if (token.endsWith("px")) {
    const pixels = Number.parseFloat(token);
    if (Number.isFinite(pixels)) return { fraction: 0, offset: pixels };
  }
  return { fraction: 0.5, offset: 0 };
}

export function parseObjectPosition(value: string) {
  const [xToken = "50%", yToken = "50%"] = value.trim().split(/\s+/);
  const x = parsePositionToken(xToken, "x");
  const y = parsePositionToken(yToken, "y");
  return {
    objectPositionX: x.fraction,
    objectPositionXOffset: x.offset,
    objectPositionY: y.fraction,
    objectPositionYOffset: y.offset,
  };
}

function isValidLandmark(landmark: FaceLandmark | undefined): landmark is FaceLandmark {
  return Boolean(landmark && Number.isFinite(landmark.x) && Number.isFinite(landmark.y));
}

export function mapLandmarkToPreview(
  landmark: FaceLandmark,
  source: FrameViewport,
  viewport: FrameViewport,
  options: PreviewMappingOptions = {},
) {
  const scale = options.fit === "contain"
    ? Math.min(viewport.width / source.width, viewport.height / source.height)
    : Math.max(viewport.width / source.width, viewport.height / source.height);
  const renderedWidth = source.width * scale;
  const renderedHeight = source.height * scale;
  const objectPositionX = clamp(options.objectPositionX ?? 0.5, 0, 1);
  const objectPositionY = clamp(options.objectPositionY ?? 0.5, 0, 1);
  return {
    x: landmark.x * renderedWidth + (viewport.width - renderedWidth) * objectPositionX + (options.objectPositionXOffset ?? 0),
    y: landmark.y * renderedHeight + (viewport.height - renderedHeight) * objectPositionY + (options.objectPositionYOffset ?? 0),
  };
}

export function mirrorPreviewX(x: number, viewportWidth: number) {
  return viewportWidth - x;
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

export function poseSmoothingAlpha(deltaMs: number, timeConstantMs = 60) {
  if (!Number.isFinite(deltaMs) || deltaMs <= 0 || !Number.isFinite(timeConstantMs) || timeConstantMs <= 0) return 0;
  return 1 - Math.exp(-Math.min(deltaMs, 1000) / timeConstantMs);
}

function matrixEuler(matrix: FaceTransformMatrix | undefined) {
  if (
    !matrix ||
    matrix.rows !== 4 ||
    matrix.columns !== 4 ||
    matrix.data.length !== 16 ||
    matrix.data.some((value) => !Number.isFinite(value))
  ) return null;

  const m00 = matrix.data[0];
  const m10 = matrix.data[1];
  const m20 = matrix.data[2];
  const m01 = matrix.data[4];
  const m11 = matrix.data[5];
  const m21 = matrix.data[6];
  const m22 = matrix.data[10];
  const yaw = Math.asin(clamp(-m20, -1, 1));
  const nearGimbalLock = Math.abs(m20) > 0.9999;
  return {
    pitch: nearGimbalLock ? 0 : Math.atan2(m21, m22),
    yaw,
    roll: nearGimbalLock ? Math.atan2(-m01, m11) : Math.atan2(m10, m00),
  };
}

export function calculateFramePose(
  landmarks: readonly FaceLandmark[],
  source: FrameViewport,
  viewport: FrameViewport,
  transformationMatrix?: FaceTransformMatrix,
  mappingOptions: PreviewMappingOptions = {},
): FramePose | null {
  if (
    !Number.isFinite(source.width) || source.width <= 0 ||
    !Number.isFinite(source.height) || source.height <= 0 ||
    !Number.isFinite(viewport.width) || viewport.width <= 0 ||
    !Number.isFinite(viewport.height) || viewport.height <= 0
  ) return null;

  const outerLeft = landmarks[33];
  const outerRight = landmarks[263];
  const innerLeft = landmarks[133];
  const innerRight = landmarks[362];
  const faceLeft = landmarks[234];
  const faceRight = landmarks[454];
  const nose = landmarks[1];
  const bridge = landmarks[168];
  if (![outerLeft, outerRight, innerLeft, innerRight, faceLeft, faceRight, nose, bridge].every(isValidLandmark)) return null;

  const map = (landmark: FaceLandmark) => mapLandmarkToPreview(landmark, source, viewport, mappingOptions);
  const mappedOuterLeft = map(outerLeft);
  const mappedOuterRight = map(outerRight);
  const mappedInnerLeft = map(innerLeft);
  const mappedInnerRight = map(innerRight);
  const leftEye = {
    x: (mappedOuterLeft.x + mappedInnerLeft.x) / 2,
    y: (mappedOuterLeft.y + mappedInnerLeft.y) / 2,
  };
  const rightEye = {
    x: (mappedOuterRight.x + mappedInnerRight.x) / 2,
    y: (mappedOuterRight.y + mappedInnerRight.y) / 2,
  };
  const eyeDistance = Math.hypot(rightEye.x - leftEye.x, rightEye.y - leftEye.y);
  const mappedFaceLeft = map(faceLeft);
  const mappedFaceRight = map(faceRight);
  const faceWidth = Math.hypot(mappedFaceRight.x - mappedFaceLeft.x, mappedFaceRight.y - mappedFaceLeft.y);
  const eyeToFaceRatio = eyeDistance / faceWidth;
  if (
    !Number.isFinite(eyeDistance) || eyeDistance < 8 ||
    !Number.isFinite(faceWidth) || faceWidth < eyeDistance ||
    eyeToFaceRatio < 0.2 || eyeToFaceRatio > 0.85
  ) return null;

  const zLeft = Number.isFinite(outerLeft.z) ? outerLeft.z ?? 0 : 0;
  const zRight = Number.isFinite(outerRight.z) ? outerRight.z ?? 0 : 0;
  const landmarkYaw = clamp(((zRight - zLeft) / Math.max(Math.abs(outerRight.x - outerLeft.x), 0.01)) * 2.2, -0.7, 0.7);
  const mappedNose = map(nose);
  const mappedBridge = map(bridge);
  const noseDepth = (mappedNose.y - mappedBridge.y) / eyeDistance;
  const matrixRotation = matrixEuler(transformationMatrix);

  return {
    x: mappedBridge.x,
    y: mappedBridge.y,
    width: eyeDistance * (FRAME_MODEL_DIMENSIONS.frontWidth / FRAME_MODEL_DIMENSIONS.lensCenterSeparation),
    roll: matrixRotation?.roll ?? -Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x),
    yaw: matrixRotation?.yaw ?? landmarkYaw,
    pitch: matrixRotation?.pitch ?? clamp((noseDepth - 0.26) * 1.4, -0.3, 0.3),
    eyeDistance,
    faceWidth,
    leftEye,
    rightEye,
    bridge: mappedBridge,
  };
}

export function smoothFramePose(previous: FramePose | null, next: FramePose, amount = 0.35): FramePose {
  const alpha = clamp(amount, 0, 1);
  if (!previous) return next;
  const angleDelta = (next.roll - previous.roll + Math.PI * 3) % (Math.PI * 2) - Math.PI;
  return {
    x: previous.x + (next.x - previous.x) * alpha,
    y: previous.y + (next.y - previous.y) * alpha,
    width: previous.width + (next.width - previous.width) * alpha,
    roll: previous.roll + angleDelta * alpha,
    yaw: previous.yaw + (next.yaw - previous.yaw) * alpha,
    pitch: previous.pitch + (next.pitch - previous.pitch) * alpha,
    eyeDistance: previous.eyeDistance + (next.eyeDistance - previous.eyeDistance) * alpha,
    faceWidth: previous.faceWidth + (next.faceWidth - previous.faceWidth) * alpha,
    leftEye: {
      x: previous.leftEye.x + (next.leftEye.x - previous.leftEye.x) * alpha,
      y: previous.leftEye.y + (next.leftEye.y - previous.leftEye.y) * alpha,
    },
    rightEye: {
      x: previous.rightEye.x + (next.rightEye.x - previous.rightEye.x) * alpha,
      y: previous.rightEye.y + (next.rightEye.y - previous.rightEye.y) * alpha,
    },
    bridge: {
      x: previous.bridge.x + (next.bridge.x - previous.bridge.x) * alpha,
      y: previous.bridge.y + (next.bridge.y - previous.bridge.y) * alpha,
    },
  };
}
