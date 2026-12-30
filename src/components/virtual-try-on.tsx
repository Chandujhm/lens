"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Camera, Check, Glasses, RotateCcw, ShieldCheck, Upload, X } from "lucide-react";
import { ShopNavigation } from "@/components/shop-navigation";
import { formatINR, products, type StoreProduct } from "@/data/catalog";
import {
  calculateFramePose,
  FRAME_MODEL_DIMENSIONS,
  hasUsablePhotoSize,
  localToViewport,
  mapLandmarkToPreview,
  mirrorPreviewX,
  parseObjectPosition,
  poseSmoothingAlpha,
  smoothFramePose,
  viewportToLocal,
  type FaceLandmark,
  type FaceTransformMatrix,
  type FramePoint,
  type FramePose,
  type FrameRect,
  type FrameViewport,
} from "@/lib/try-on-fit";
import { TryOnRenderer } from "@/lib/try-on-renderer";

type TryOnStatus = "ready" | "loading" | "live" | "photo" | "error";
type FaceLandmarkerInstance = import("@mediapipe/tasks-vision").FaceLandmarker;
type AlignmentSnapshot = {
  pose: FramePose;
  source: FrameViewport;
  viewport: FrameViewport;
  stageRect: FrameRect;
  videoRect: FrameRect;
  canvasRect: FrameRect;
  canvasBuffer: FrameViewport;
  overlayOrigin: FramePoint;
  rawLandmark: FaceLandmark;
  mappedLocal: FramePoint;
  expectedViewport: FramePoint;
  localOverlay: FramePoint;
  projectedModel: FramePoint;
  modelViewport: FramePoint;
  difference: FramePoint;
  markers: { video: FramePoint; local: FramePoint; model: FramePoint };
  objectFit: string;
  objectPosition: string;
  dpr: number;
};

function getPreviewMappingOptions(element: Element | null) {
  const style = element ? window.getComputedStyle(element) : null;
  const objectPosition = style?.objectPosition ?? "50% 50%";
  return {
    fit: style?.objectFit === "contain" ? "contain" as const : "cover" as const,
    ...parseObjectPosition(objectPosition),
    objectPosition,
  };
}

const tryOnProducts = products.filter((product) =>
  !["contact-lenses", "accessories"].includes(product.category.slug),
);

function getErrorMessage(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError") {
      return "Camera permission was blocked. Allow camera access for localhost, or use a photo instead.";
    }
    if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
      return "No camera was found. Connect a webcam or use a photo instead.";
    }
    if (error.name === "NotReadableError" || error.name === "TrackStartError") {
      return "The camera is already in use by another app. Close it and try again, or use a photo.";
    }
  }
  return error instanceof Error ? error.message : "The try-on could not start. Please try again.";
}

export function VirtualTryOn({
  initialProductSlug = "",
  initialDebug = false,
}: {
  initialProductSlug?: string;
  initialDebug?: boolean;
}) {
  const debugEnabled = initialDebug && process.env.NODE_ENV !== "production";
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct>(
    () => tryOnProducts.find((product) => product.slug === initialProductSlug) ?? tryOnProducts[0],
  );
  const [colorIndex, setColorIndex] = useState(0);
  const [status, setStatus] = useState<TryOnStatus>("ready");
  const [errorMessage, setErrorMessage] = useState("");
  const [faceDetected, setFaceDetected] = useState(false);
  const [diagnostics, setDiagnostics] = useState({ fps: 0, inferenceMs: 0 });
  const [alignmentSnapshot, setAlignmentSnapshot] = useState<AlignmentSnapshot | null>(null);
  const [photoUrl, setPhotoUrl] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const rendererRef = useRef<TryOnRenderer | null>(null);
  const videoLandmarkerRef = useRef<FaceLandmarkerInstance | null>(null);
  const imageLandmarkerRef = useRef<FaceLandmarkerInstance | null>(null);
  const landmarkerInstancesRef = useRef<FaceLandmarkerInstance[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const animationRef = useRef<number | null>(null);
  const detectionSessionRef = useRef(0);
  const poseRef = useRef<FramePose | null>(null);
  const lastPoseTimestampRef = useRef<number | null>(null);
  const landmarksRef = useRef<readonly FaceLandmark[] | null>(null);
  const sourceSizeRef = useRef<FrameViewport | null>(null);
  const transformationMatrixRef = useRef<FaceTransformMatrix | null>(null);
  const photoUrlRef = useRef("");

  const getCurrentMappingOptions = useCallback(() => {
    const photo = photoUrl ? mediaRef.current?.querySelector("img") ?? null : null;
    return getPreviewMappingOptions(photo ?? videoRef.current);
  }, [photoUrl]);

  const captureAlignment = useCallback((pose: FramePose, source: FrameViewport, rawLandmark: FaceLandmark) => {
    const stage = stageRef.current;
    const media = mediaRef.current;
    const canvas = canvasRef.current;
    const renderer = rendererRef.current;
    if (!stage || !media || !canvas || !renderer) return;

    const stageBounds = stage.getBoundingClientRect();
    const canvasBounds = canvas.getBoundingClientRect();
    const displayedElement = photoUrl
      ? media.querySelector("img")
      : videoRef.current;
    const displayedBounds = (displayedElement ?? media).getBoundingClientRect();
    const stageRect: FrameRect = {
      left: stageBounds.left,
      top: stageBounds.top,
      width: stageBounds.width,
      height: stageBounds.height,
    };
    const videoRect: FrameRect = {
      left: displayedBounds.left,
      top: displayedBounds.top,
      width: displayedBounds.width,
      height: displayedBounds.height,
    };
    const canvasRect: FrameRect = {
      left: canvasBounds.left,
      top: canvasBounds.top,
      width: canvasBounds.width,
      height: canvasBounds.height,
    };
    const viewport = { width: canvasRect.width, height: canvasRect.height };
    const mapping = getCurrentMappingOptions();
    const mappedLocal = mapLandmarkToPreview(rawLandmark, source, viewport, mapping);
    const expectedViewport = localToViewport({
      x: mirrorPreviewX(mappedLocal.x, videoRect.width),
      y: mappedLocal.y,
    }, videoRect);
    const localOverlay = viewportToLocal(expectedViewport, canvasRect);
    const localOverlayViewport = localToViewport(localOverlay, canvasRect);
    const projectedModel = renderer.getProjectedBridge();
    const modelViewport = localToViewport({
      x: mirrorPreviewX(projectedModel.x, canvasRect.width),
      y: projectedModel.y,
    }, canvasRect);
    const overlayOrigin = {
      x: stageRect.left + stage.clientLeft,
      y: stageRect.top + stage.clientTop,
    };
    const overlayRect: FrameRect = {
      left: overlayOrigin.x,
      top: overlayOrigin.y,
      width: stage.clientWidth,
      height: stage.clientHeight,
    };

    setAlignmentSnapshot({
      pose,
      source,
      viewport,
      stageRect,
      videoRect,
      canvasRect,
      canvasBuffer: { width: canvas.width, height: canvas.height },
      overlayOrigin,
      rawLandmark,
      mappedLocal,
      expectedViewport,
      localOverlay,
      projectedModel,
      modelViewport,
      difference: { x: modelViewport.x - expectedViewport.x, y: modelViewport.y - expectedViewport.y },
      markers: {
        video: viewportToLocal(expectedViewport, overlayRect),
        local: viewportToLocal(localOverlayViewport, overlayRect),
        model: viewportToLocal(modelViewport, overlayRect),
      },
      objectFit: mapping.fit,
      objectPosition: mapping.objectPosition,
      dpr: window.devicePixelRatio || 1,
    });
  }, [getCurrentMappingOptions, photoUrl]);

  useEffect(() => {
    if (!initialProductSlug) return;
    const controller = new AbortController();
    void fetch(`/api/products/${encodeURIComponent(initialProductSlug)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) return;
        const result: unknown = await response.json();
        if (
          result && typeof result === "object" && "product" in result &&
          result.product && typeof result.product === "object" &&
          "slug" in result.product && result.product.slug === initialProductSlug &&
          "category" in result.product && result.product.category &&
          typeof result.product.category === "object" &&
          "slug" in result.product.category &&
          !["contact-lenses", "accessories"].includes(String(result.product.category.slug))
        ) {
          setSelectedProduct(result.product as StoreProduct);
          setColorIndex(0);
        }
      })
      .catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          console.warn("Could not load live frame details for virtual try-on.", error);
        }
      });
    return () => controller.abort();
  }, [initialProductSlug]);

  const ensureRenderer = useCallback(() => {
    if (!canvasRef.current) {
      throw new Error("The virtual try-on canvas is not available.");
    }
    if (!rendererRef.current) rendererRef.current = new TryOnRenderer(canvasRef.current);
    const bounds = canvasRef.current.getBoundingClientRect();
    rendererRef.current.setSize(bounds.width, bounds.height);
    return { renderer: rendererRef.current, viewport: { width: bounds.width, height: bounds.height } };
  }, []);

  const resizePreview = useCallback(() => {
    if (!canvasRef.current || !rendererRef.current) return;
    const bounds = canvasRef.current.getBoundingClientRect();
    rendererRef.current.setSize(bounds.width, bounds.height);
    if (landmarksRef.current && sourceSizeRef.current) {
      const viewport = { width: bounds.width, height: bounds.height };
      const pose = calculateFramePose(
        landmarksRef.current,
        sourceSizeRef.current,
        viewport,
        transformationMatrixRef.current ?? undefined,
        getCurrentMappingOptions(),
      );
      if (pose) {
        poseRef.current = pose;
        rendererRef.current.render(pose);
        if (debugEnabled) captureAlignment(pose, sourceSizeRef.current, landmarksRef.current[168]);
      }
    }
  }, [captureAlignment, debugEnabled, getCurrentMappingOptions]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver(resizePreview);
    observer.observe(stage);
    window.addEventListener("orientationchange", resizePreview);
    return () => {
      observer.disconnect();
      window.removeEventListener("orientationchange", resizePreview);
    };
  }, [resizePreview]);

  const ensureLandmarker = useCallback(async (mode: "VIDEO" | "IMAGE") => {
    const landmarkerRef = mode === "VIDEO" ? videoLandmarkerRef : imageLandmarkerRef;
    if (landmarkerRef.current) return landmarkerRef.current;
    const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
    let landmarker: FaceLandmarkerInstance;
    try {
      landmarker = await FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: "/mediapipe/face_landmarker.task", delegate: "GPU" },
        numFaces: 1,
        runningMode: mode,
        outputFacialTransformationMatrixes: true,
        minFaceDetectionConfidence: 0.55,
        minFacePresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
    } catch (gpuError: unknown) {
      console.info("MediaPipe GPU delegate unavailable; using CPU inference.", gpuError);
      landmarker = await FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: "/mediapipe/face_landmarker.task", delegate: "CPU" },
        numFaces: 1,
        runningMode: mode,
        outputFacialTransformationMatrixes: true,
        minFaceDetectionConfidence: 0.55,
        minFacePresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
    }
    landmarkerRef.current = landmarker;
    landmarkerInstancesRef.current.push(landmarker);
    return landmarker;
  }, []);

  const stopCamera = useCallback(() => {
    detectionSessionRef.current += 1;
    if (animationRef.current !== null) cancelAnimationFrame(animationRef.current);
    animationRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    poseRef.current = null;
    lastPoseTimestampRef.current = null;
    landmarksRef.current = null;
    sourceSizeRef.current = null;
    transformationMatrixRef.current = null;
    rendererRef.current?.clear();
    setFaceDetected(false);
    setAlignmentSnapshot(null);
    setStatus("ready");
  }, []);

  useEffect(() => {
    rendererRef.current?.setFrame(
      selectedProduct.shape,
      selectedProduct.colors[colorIndex]?.hex ?? selectedProduct.colors[0].hex,
      selectedProduct.category.slug === "sunglasses",
    );
    if (poseRef.current) rendererRef.current?.render(poseRef.current);
  }, [colorIndex, selectedProduct]);

  useEffect(() => {
    const landmarkerInstances = landmarkerInstancesRef.current;
    return () => {
      if (animationRef.current !== null) cancelAnimationFrame(animationRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      landmarkerInstances.forEach((landmarker) => landmarker.close());
      rendererRef.current?.dispose();
      if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
    };
  }, []);

  async function startCamera() {
    const session = detectionSessionRef.current + 1;
    detectionSessionRef.current = session;
    setErrorMessage("");
    setStatus("loading");
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
    photoUrlRef.current = "";
    setPhotoUrl("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("error");
      setErrorMessage("This browser cannot access a camera. Use a recent browser or choose a photo.");
      return;
    }

    try {
      const { renderer } = ensureRenderer();
      renderer.setFrame(
        selectedProduct.shape,
        selectedProduct.colors[colorIndex]?.hex ?? selectedProduct.colors[0].hex,
        selectedProduct.category.slug === "sunglasses",
      );
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 720 } },
      });
      if (session !== detectionSessionRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) throw new Error("The camera preview could not be created.");
      video.srcObject = stream;
      await video.play();
      const landmarker = await ensureLandmarker("VIDEO");
      if (session !== detectionSessionRef.current) return;
      setStatus("live");

      let lastInference = 0;
      let diagnosticStart = performance.now();
      let frameCount = 0;
      let inferenceTotal = 0;
      let lastFaceState = false;
      let lastTimestamp = -1;
      const detect = (time: number) => {
        if (session !== detectionSessionRef.current) return;
        const currentVideo = videoRef.current;
        const currentCanvas = canvasRef.current;
        const currentRenderer = rendererRef.current;
        if (!currentVideo || !currentCanvas || !currentRenderer || currentVideo.readyState < 2) {
          animationRef.current = requestAnimationFrame(detect);
          return;
        }
        if (time - lastInference >= 33) {
          lastInference = time;
          const bounds = currentCanvas.getBoundingClientRect();
          const viewport = { width: bounds.width, height: bounds.height };
          currentRenderer.setSize(bounds.width, bounds.height);
          try {
            const startedAt = performance.now();
            const timestamp = Math.max(time, lastTimestamp + 0.001);
            lastTimestamp = timestamp;
            const result = landmarker.detectForVideo(currentVideo, timestamp);
            const inferenceMs = performance.now() - startedAt;
            inferenceTotal += inferenceMs;
            frameCount += 1;
            const face = result.faceLandmarks[0];
            sourceSizeRef.current = { width: currentVideo.videoWidth, height: currentVideo.videoHeight };
            landmarksRef.current = face ?? null;
            transformationMatrixRef.current = result.facialTransformationMatrixes[0] ?? null;
            const nextPose = face
              ? calculateFramePose(
                  face,
                  sourceSizeRef.current,
                  viewport,
                  result.facialTransformationMatrixes[0],
                  getCurrentMappingOptions(),
                )
              : null;
            if (nextPose) {
              const deltaMs = lastPoseTimestampRef.current === null
                ? 1000
                : timestamp - lastPoseTimestampRef.current;
              const alpha = poseSmoothingAlpha(deltaMs);
              const smoothedPose = smoothFramePose(poseRef.current, nextPose, alpha);
              poseRef.current = {
                ...smoothedPose,
                roll: nextPose.roll,
                yaw: nextPose.yaw,
                pitch: nextPose.pitch,
              };
              lastPoseTimestampRef.current = timestamp;
              currentRenderer.render(poseRef.current, alpha);
            } else {
              poseRef.current = null;
              lastPoseTimestampRef.current = null;
              currentRenderer.clear();
            }
            const visible = Boolean(nextPose);
            if (visible !== lastFaceState) {
              lastFaceState = visible;
              setFaceDetected(visible);
            }
            if (time - diagnosticStart >= 1000) {
              setDiagnostics({
                fps: Math.round((frameCount * 1000) / (time - diagnosticStart)),
                inferenceMs: Math.round(inferenceTotal / Math.max(frameCount, 1)),
              });
              const rawBridge = landmarksRef.current?.[168];
              if (debugEnabled && poseRef.current && sourceSizeRef.current && rawBridge) {
                captureAlignment(poseRef.current, sourceSizeRef.current, rawBridge);
              } else if (debugEnabled) {
                setAlignmentSnapshot(null);
              }
              diagnosticStart = time;
              frameCount = 0;
              inferenceTotal = 0;
            }
          } catch (error: unknown) {
            if (session !== detectionSessionRef.current) return;
            stopCamera();
            setStatus("error");
            setErrorMessage(getErrorMessage(error));
            return;
          }
        }
        animationRef.current = requestAnimationFrame(detect);
      };
      animationRef.current = requestAnimationFrame(detect);
    } catch (error: unknown) {
      if (session !== detectionSessionRef.current) return;
      stopCamera();
      setStatus("error");
      setErrorMessage(getErrorMessage(error));
    }
  }

  async function handlePhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus("error");
      setErrorMessage("Choose a valid image file.");
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setStatus("error");
      setErrorMessage("Choose an image smaller than 12 MB.");
      return;
    }
    stopCamera();
    setStatus("loading");
    setErrorMessage("");
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
    const nextPhotoUrl = URL.createObjectURL(file);
    photoUrlRef.current = nextPhotoUrl;
    setPhotoUrl(nextPhotoUrl);
    try {
      const image = new window.Image();
      image.src = nextPhotoUrl;
      await image.decode();
      if (!hasUsablePhotoSize(image.naturalWidth, image.naturalHeight)) {
        throw new Error("Choose a photo at least 160 pixels wide and tall for reliable face tracking.");
      }
      const landmarker = await ensureLandmarker("IMAGE");
      const { renderer, viewport } = ensureRenderer();
      const result = landmarker.detect(image);
      const face = result.faceLandmarks[0];
      sourceSizeRef.current = { width: image.naturalWidth, height: image.naturalHeight };
      landmarksRef.current = face ?? null;
      transformationMatrixRef.current = result.facialTransformationMatrixes[0] ?? null;
      const pose = face
        ? calculateFramePose(
            face,
            { width: image.naturalWidth, height: image.naturalHeight },
            viewport,
            transformationMatrixRef.current ?? undefined,
            getCurrentMappingOptions(),
          )
        : null;
      if (!pose) {
        renderer.clear();
        setStatus("error");
        setErrorMessage("No face was found in that photo. Try a clear, front-facing photo.");
        return;
      }
      poseRef.current = pose;
      lastPoseTimestampRef.current = null;
      renderer.setFrame(
        selectedProduct.shape,
        selectedProduct.colors[colorIndex]?.hex ?? selectedProduct.colors[0].hex,
        selectedProduct.category.slug === "sunglasses",
      );
      renderer.render(pose);
      const rawBridge = face?.[168];
      if (debugEnabled && rawBridge) captureAlignment(pose, sourceSizeRef.current, rawBridge);
      setFaceDetected(true);
      setStatus("photo");
    } catch (error: unknown) {
      setStatus("error");
      setErrorMessage(getErrorMessage(error));
    }
  }

  function clearPhoto() {
    stopCamera();
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
    photoUrlRef.current = "";
    setPhotoUrl("");
    rendererRef.current?.clear();
    setStatus("ready");
    setErrorMessage("");
  }

  function handleProductChange(slug: string) {
    const product = tryOnProducts.find((item) => item.slug === slug);
    if (!product) return;
    setSelectedProduct(product);
    setColorIndex(0);
    const url = new URL(window.location.href);
    url.searchParams.set("product", product.slug);
    window.history.replaceState(null, "", url);
  }

  const selectedColor = selectedProduct.colors[colorIndex] ?? selectedProduct.colors[0];
  const debugMarkers = alignmentSnapshot
    ? [
        { kind: "video-bridge", point: alignmentSnapshot.markers.video },
        { kind: "local-bridge", point: alignmentSnapshot.markers.local },
        { kind: "model-bridge", point: alignmentSnapshot.markers.model },
      ]
    : [];

  return (
    <>
      <ShopNavigation />
      <main className="tryon-page page-shell">
        <Link className="tryon-back" href="/shop"><ArrowLeft size={16} /> Back to the collection</Link>
        <header className="tryon-heading">
          <span className="eyebrow"><Glasses size={15} /> SIRI VIRTUAL TRY-ON</span>
          <h1>Find your frame, <em>face to face.</em></h1>
          <p>Move naturally to preview a locally rendered frame that follows your face. Fit is an on-screen estimate, not a prescription or a measured optical fitting.</p>
        </header>

        <section className="tryon-layout" aria-label="Virtual frame try-on">
          <div className="tryon-stage-column">
            <div className={`tryon-stage${photoUrl ? " tryon-stage--photo" : ""}`} ref={stageRef}>
              <div className="tryon-stage__media" ref={mediaRef}>
                {photoUrl && <Image alt="Your selected photo for local frame try-on" className="tryon-stage__photo" fill sizes="100vw" src={photoUrl} unoptimized />}
                <video
                  aria-label="Live mirrored camera preview"
                  autoPlay
                  className={`tryon-stage__video${photoUrl ? " is-hidden" : ""}`}
                  muted
                  playsInline
                  ref={videoRef}
                />
                <canvas aria-label="3D frame overlay" className="tryon-stage__canvas" ref={canvasRef} />
              </div>
              {debugEnabled && alignmentSnapshot && (
                <>
                  <div className="tryon-debug-layer" aria-hidden="true">
                    {debugMarkers.map(({ kind, point }) => {
                      return (
                        <i
                          className={`tryon-debug-marker tryon-debug-marker--${kind}`}
                          key={kind}
                          style={{
                            left: `${point.x}px`,
                            top: `${point.y}px`,
                          }}
                        />
                      );
                    })}
                  </div>
                  <div className="tryon-debug-stats" aria-live="polite">
                    <b>Alignment debug</b>
                    <span>input {alignmentSnapshot.source.width}×{alignmentSnapshot.source.height}px</span>
                    <span>preview {alignmentSnapshot.viewport.width.toFixed(0)}×{alignmentSnapshot.viewport.height.toFixed(0)} CSS px</span>
                    <span>stage rect ({alignmentSnapshot.stageRect.left.toFixed(1)}, {alignmentSnapshot.stageRect.top.toFixed(1)}) {alignmentSnapshot.stageRect.width.toFixed(1)}×{alignmentSnapshot.stageRect.height.toFixed(1)}</span>
                    <span>video rect ({alignmentSnapshot.videoRect.left.toFixed(1)}, {alignmentSnapshot.videoRect.top.toFixed(1)}) {alignmentSnapshot.videoRect.width.toFixed(1)}×{alignmentSnapshot.videoRect.height.toFixed(1)}</span>
                    <span>canvas rect ({alignmentSnapshot.canvasRect.left.toFixed(1)}, {alignmentSnapshot.canvasRect.top.toFixed(1)}) {alignmentSnapshot.canvasRect.width.toFixed(1)}×{alignmentSnapshot.canvasRect.height.toFixed(1)}</span>
                    <span>buffer {alignmentSnapshot.canvasBuffer.width}×{alignmentSnapshot.canvasBuffer.height}px · DPR {alignmentSnapshot.dpr.toFixed(2)}</span>
                    <span>raw bridge ({alignmentSnapshot.rawLandmark.x.toFixed(4)}, {alignmentSnapshot.rawLandmark.y.toFixed(4)}) · {alignmentSnapshot.objectFit} {alignmentSnapshot.objectPosition}</span>
                    <span>mapped local ({alignmentSnapshot.mappedLocal.x.toFixed(1)}, {alignmentSnapshot.mappedLocal.y.toFixed(1)})</span>
                    <span>video viewport ({alignmentSnapshot.expectedViewport.x.toFixed(1)}, {alignmentSnapshot.expectedViewport.y.toFixed(1)})</span>
                    <span>overlay local ({alignmentSnapshot.localOverlay.x.toFixed(1)}, {alignmentSnapshot.localOverlay.y.toFixed(1)})</span>
                    <span>model projected local ({alignmentSnapshot.projectedModel.x.toFixed(1)}, {alignmentSnapshot.projectedModel.y.toFixed(1)})</span>
                    <span>model viewport ({alignmentSnapshot.modelViewport.x.toFixed(1)}, {alignmentSnapshot.modelViewport.y.toFixed(1)})</span>
                    <span>model − bridge ({alignmentSnapshot.difference.x.toFixed(1)}, {alignmentSnapshot.difference.y.toFixed(1)})px</span>
                    <span>eyes {alignmentSnapshot.pose.eyeDistance.toFixed(1)}px · face {alignmentSnapshot.pose.faceWidth.toFixed(1)}px</span>
                    <span>bridge ({alignmentSnapshot.pose.x.toFixed(1)}, {alignmentSnapshot.pose.y.toFixed(1)}) · frame scale {(alignmentSnapshot.pose.width / FRAME_MODEL_DIMENSIONS.frontWidth).toFixed(2)}</span>
                    <span>yaw {((alignmentSnapshot.pose.yaw * 180) / Math.PI).toFixed(1)}° · pitch {((alignmentSnapshot.pose.pitch * 180) / Math.PI).toFixed(1)}° · roll {((alignmentSnapshot.pose.roll * 180) / Math.PI).toFixed(1)}°</span>
                    <span>markers: red video · green local · blue projected model</span>
                  </div>
                </>
              )}
              {!faceDetected && (
                <div className="tryon-stage__guide">
                  <span className="tryon-guide-face" aria-hidden="true"><i /><b /><em /></span>
                  <strong>{status === "loading" ? "Preparing your private try-on…" : photoUrl ? "Finding a face…" : "Position your face in the guide"}</strong>
                  <small>Look toward the camera · Keep your eyes visible</small>
                </div>
              )}
              {faceDetected && (
                <div className="tryon-stage__live"><i /> {status === "photo" ? "PHOTO PREVIEW" : "FACE TRACKING"}</div>
              )}
              <div className="tryon-stage__privacy"><ShieldCheck size={14} /> Face processing stays on this device</div>
            </div>
            <div className="tryon-controls">
              {status === "live" ? (
                <button className="button button--primary" onClick={stopCamera} type="button"><X size={16} /> Stop camera</button>
              ) : photoUrl ? (
                <button className="button button--primary" onClick={clearPhoto} type="button"><RotateCcw size={16} /> Clear photo</button>
              ) : (
                <button className="button button--primary" disabled={status === "loading"} onClick={() => void startCamera()} type="button">
                  <Camera size={16} /> {status === "loading" ? "Starting…" : "Start camera"}
                </button>
              )}
              <button className="button button--secondary" disabled={status === "loading"} onClick={() => uploadRef.current?.click()} type="button">
                <Upload size={16} /> Use a photo
              </button>
              <input
                accept="image/*"
                aria-label="Choose a photo for local virtual try-on"
                className="tryon-file-input"
                onChange={(event) => {
                  void handlePhoto(event.currentTarget.files?.[0]);
                  event.currentTarget.value = "";
                }}
                ref={uploadRef}
                type="file"
              />
            </div>
            {errorMessage && <p className="tryon-error" role="alert">{errorMessage}</p>}
            <p className="tryon-instructions"><Check size={15} /> Use a bright, front-facing view. Photo previews are processed locally and are not uploaded.</p>
            {status === "live" && <p className="tryon-diagnostics" aria-live="polite">Tracking {diagnostics.fps} FPS · model inference {diagnostics.inferenceMs} ms/frame</p>}
          </div>

          <aside className="tryon-product-panel">
            <div className="tryon-panel-heading"><span className="eyebrow">YOUR FRAME</span><h2>Make it yours</h2></div>
            <label className="tryon-select-label" htmlFor="tryon-product">Choose a Siri frame</label>
            <select id="tryon-product" onChange={(event) => handleProductChange(event.target.value)} value={selectedProduct.slug}>
              {tryOnProducts.map((product) => <option key={product.slug} value={product.slug}>{product.name} · {product.shape}</option>)}
            </select>
            <div className="tryon-product-summary">
              <span>{selectedProduct.brand.name} · {selectedProduct.category.name}</span>
              <strong>{selectedProduct.name}</strong>
              <b>{formatINR(selectedProduct.pricePaise)}</b>
            </div>
            <span className="tryon-select-label">Frame color · {selectedColor.name}</span>
            <div className="tryon-colors">
              {selectedProduct.colors.map((color, index) => (
                <button
                  aria-label={`Choose ${color.name} frame color`}
                  aria-pressed={index === colorIndex}
                  className={index === colorIndex ? "is-selected" : ""}
                  key={color.name}
                  onClick={() => setColorIndex(index)}
                  style={{ backgroundColor: color.hex }}
                  title={color.name}
                  type="button"
                />
              ))}
            </div>
            <div className="tryon-fit-note">
              <ShieldCheck size={18} />
              <p><b>Private by design</b><span>Face landmarks are calculated in your browser. The camera feed and photo are not sent to Siri Glasses.</span></p>
            </div>
            <Link className="button button--secondary tryon-product-link" href={`/products/${selectedProduct.slug}`}>View frame details</Link>
          </aside>
        </section>
      </main>
      <footer className="shop-page-footer"><Link href="/">Siri Glasses</Link><span>Virtual fit is a style preview only; frame sizing and prescription advice require an in-person optician.</span></footer>
    </>
  );
}
