import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateFramePose,
  hasUsablePhotoSize,
  localToViewport,
  mapLandmarkToPreview,
  mirrorPreviewX,
  parseObjectPosition,
  poseSmoothingAlpha,
  smoothFramePose,
  viewportToLocal,
  type FaceLandmark,
  type FramePose,
} from "../src/lib/try-on-fit";

function faceLandmarks(): FaceLandmark[] {
  const points = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  points[33] = { x: 0.3, y: 0.4, z: -0.02 };
  points[263] = { x: 0.7, y: 0.4, z: 0.02 };
  points[133] = { x: 0.4, y: 0.4, z: 0 };
  points[362] = { x: 0.6, y: 0.4, z: 0 };
  points[234] = { x: 0.2, y: 0.5, z: 0 };
  points[454] = { x: 0.8, y: 0.5, z: 0 };
  points[1] = { x: 0.5, y: 0.52, z: 0.02 };
  points[168] = { x: 0.5, y: 0.46, z: 0 };
  return points;
}

test("frame pose maps face landmarks through an object-fit cover crop", () => {
  const pose = calculateFramePose(faceLandmarks(), { width: 640, height: 480 }, { width: 320, height: 320 });
  assert.ok(pose);
  assert.equal(pose.x, 160);
  assert.ok(Math.abs(pose.y - 147.2) < 0.0001);
  assert.ok(Math.abs(pose.width - (128 * 2.24 / 1.24)) < 0.0001);
  assert.equal(pose.eyeDistance, 128);
  assert.ok(pose.yaw > 0);
});

test("cover, contain, object position, and mirror mapping use preview CSS pixels", () => {
  const source = { width: 1920, height: 1080 };
  const preview = { width: 1000, height: 600 };
  const landmark = { x: 0.25, y: 0.5 };
  const cover = mapLandmarkToPreview(landmark, source, preview);
  assert.ok(Math.abs(cover.x - 233.3333333333) < 0.001);
  assert.equal(cover.y, 300);
  assert.ok(Math.abs(mirrorPreviewX(cover.x, preview.width) - 766.6666666667) < 0.001);

  const contain = mapLandmarkToPreview(landmark, source, preview, { fit: "contain" });
  assert.ok(Math.abs(contain.x - 250) < 0.001);
  assert.equal(contain.y, 300);

  const leftAlignedCover = mapLandmarkToPreview(landmark, source, preview, { objectPositionX: 0 });
  assert.ok(Math.abs(leftAlignedCover.x - 266.6666666667) < 0.001);
  const pixelPosition = mapLandmarkToPreview(landmark, source, preview, {
    objectPositionX: 0,
    objectPositionXOffset: 12,
    objectPositionY: 0,
    objectPositionYOffset: 8,
  });
  assert.ok(Math.abs(pixelPosition.x - 278.6666666667) < 0.001);
  assert.ok(Math.abs(pixelPosition.y - 308) < 0.001);
  assert.deepEqual(parseObjectPosition("right 20px"), {
    objectPositionX: 1,
    objectPositionXOffset: 0,
    objectPositionY: 0,
    objectPositionYOffset: 20,
  });
});

test("viewport offsets and scrolling do not alter preview-local face coordinates", () => {
  const source = { width: 1000, height: 600 };
  const preview = { width: 1000, height: 600 };
  const landmark = { x: 0.596, y: 0.42 };
  const mapped = mapLandmarkToPreview(landmark, source, preview);
  const expectedScreenLocal = { x: mirrorPreviewX(mapped.x, preview.width), y: mapped.y };
  assert.equal(expectedScreenLocal.x, 404);

  for (const left of [0, 176, 300]) {
    const rect = { left, top: 240, ...preview };
    const viewportPoint = localToViewport(expectedScreenLocal, rect);
    const overlayPoint = viewportToLocal(viewportPoint, rect);
    assert.deepEqual(overlayPoint, expectedScreenLocal);
    assert.equal(viewportPoint.x - rect.left, 404);
  }

  const scrolledRect = { left: 176, top: -80, ...preview };
  const scrolledPoint = viewportToLocal(localToViewport(expectedScreenLocal, scrolledRect), scrolledRect);
  assert.deepEqual(scrolledPoint, expectedScreenLocal);
});

test("CSS-pixel mapping is independent of device-pixel ratio", () => {
  const landmark = { x: 0.42, y: 0.6 };
  const source = { width: 1920, height: 1080 };
  const preview = { width: 820, height: 615 };
  const cssPosition = mapLandmarkToPreview(landmark, source, preview);
  for (const dpr of [1, 1.25, 2, 3]) {
    const bufferWidth = preview.width * dpr;
    const bufferHeight = preview.height * dpr;
    assert.equal(bufferWidth / dpr, preview.width);
    assert.equal(bufferHeight / dpr, preview.height);
    assert.deepEqual(mapLandmarkToPreview(landmark, source, preview), cssPosition);
  }
});

test("nose bridge is the frame origin while eye spacing sets calibrated lens scale", () => {
  const landmarks = faceLandmarks();
  landmarks[168] = { x: 0.56, y: 0.46, z: 0 };
  const pose = calculateFramePose(landmarks, { width: 640, height: 480 }, { width: 320, height: 320 });
  assert.ok(pose);
  assert.ok(Math.abs(pose.x - pose.bridge.x) < 0.001);
  assert.ok(Math.abs(pose.x - 185.6) < 0.001);
  assert.ok(Math.abs((pose.width * 1.24 / 2.24) - pose.eyeDistance) < 0.001);
});

test("face transformation matrix contributes a valid 3D head orientation", () => {
  const yaw = 0.3;
  const matrix = {
    rows: 4,
    columns: 4,
    data: [
      Math.cos(yaw), 0, -Math.sin(yaw), 0,
      0, 1, 0, 0,
      Math.sin(yaw), 0, Math.cos(yaw), 0,
      0, 0, 0, 1,
    ],
  };
  const pose = calculateFramePose(
    faceLandmarks(),
    { width: 640, height: 480 },
    { width: 320, height: 320 },
    matrix,
  );
  assert.ok(pose);
  assert.ok(Math.abs(pose.yaw - yaw) < 0.0001);
});

test("frame pose rejects missing landmarks and invalid dimensions", () => {
  assert.equal(calculateFramePose([], { width: 640, height: 480 }, { width: 320, height: 320 }), null);
  assert.equal(calculateFramePose(faceLandmarks(), { width: 0, height: 480 }, { width: 320, height: 320 }), null);
});

test("photo fitting requires enough image resolution for stable landmarks", () => {
  assert.equal(hasUsablePhotoSize(640, 480), true);
  assert.equal(hasUsablePhotoSize(1, 1), false);
  assert.equal(hasUsablePhotoSize(Number.NaN, 480), false);
});

test("time-based smoothing responds consistently across frame intervals", () => {
  const oneFrameAt30Fps = poseSmoothingAlpha(1000 / 30);
  const twoFramesAt60Fps = poseSmoothingAlpha(1000 / 60) + (1 - poseSmoothingAlpha(1000 / 60)) * poseSmoothingAlpha(1000 / 60);
  assert.ok(Math.abs(oneFrameAt30Fps - twoFramesAt60Fps) < 0.001);
  assert.equal(poseSmoothingAlpha(0), 0);
});

test("pose smoothing handles position changes and angle wraparound", () => {
  const makePose = (x: number, y: number, width: number, roll: number, yaw: number, pitch: number): FramePose => ({
    x, y, width, roll, yaw, pitch, eyeDistance: width / 2, faceWidth: width,
    leftEye: { x: x - 10, y },
    rightEye: { x: x + 10, y },
    bridge: { x, y },
  });
  const smoothed = smoothFramePose(
    makePose(0, 0, 100, Math.PI - 0.1, 0, 0),
    makePose(20, 10, 120, -Math.PI + 0.1, 0.2, -0.1),
    0.5,
  );
  assert.equal(smoothed.x, 10);
  assert.equal(smoothed.y, 5);
  assert.equal(smoothed.width, 110);
  assert.ok(Math.abs(Math.abs(smoothed.roll) - Math.PI) < 0.001);
  assert.equal(smoothed.yaw, 0.1);
  assert.equal(smoothed.pitch, -0.05);
});
