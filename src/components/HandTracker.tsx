import { useEffect, useRef, useState } from 'react';
import { Hands, Results, HAND_CONNECTIONS } from '@mediapipe/hands';
import { drawConnectors, drawLandmarks } from '@mediapipe/drawing_utils';

interface HandTrackerProps {
  onResults: (results: Results) => void;
  showDebug?: boolean;
}

export default function HandTracker({ onResults, showDebug = false }: HandTrackerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const hands = new Hands({
      locateFile: (file) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
      },
    });

    hands.setOptions({
      maxNumHands: 2,
      modelComplexity: 1,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });

    hands.onResults((results) => {
      onResults(results);

      if (showDebug && canvasRef.current && videoRef.current) {
        const canvasCtx = canvasRef.current.getContext('2d');
        if (!canvasCtx) return;

        canvasCtx.save();
        canvasCtx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        canvasCtx.drawImage(
          results.image,
          0,
          0,
          canvasRef.current.width,
          canvasRef.current.height
        );

        if (results.multiHandLandmarks) {
          for (const landmarks of results.multiHandLandmarks) {
            drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS, {
              color: '#00FF00',
              lineWidth: 5,
            });
            drawLandmarks(canvasCtx, landmarks, { color: '#FF0000', lineWidth: 2 });
          }
        }
        canvasCtx.restore();
      }
    });

    let camera: any = null;
    let animationFrameId: number;
    let isActive = true;

    const startCamera = async () => {
      if (!videoRef.current) return;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480 },
        });
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play();
          setIsReady(true);
          
          const processVideo = async () => {
            if (!isActive) return;
            if (videoRef.current) {
              try {
                await hands.send({ image: videoRef.current });
              } catch (e) {
                console.error("MediaPipe send error:", e);
              }
            }
            animationFrameId = requestAnimationFrame(processVideo);
          };
          processVideo();
        };
      } catch (err) {
        console.error('Error accessing webcam:', err);
      }
    };

    startCamera();

    return () => {
      isActive = false;
      cancelAnimationFrame(animationFrameId);
      hands.close();
      if (videoRef.current?.srcObject) {
        (videoRef.current.srcObject as MediaStream).getTracks().forEach(track => track.stop());
      }
    };
  }, [onResults, showDebug]);

  return (
    <div className="fixed bottom-4 right-4 w-48 h-36 rounded-lg overflow-hidden border-2 border-white/20 bg-black/50 z-50">
      <video
        ref={videoRef}
        className="hidden"
        playsInline
        muted
      />
      <canvas
        ref={canvasRef}
        className="w-full h-full object-cover"
        width={640}
        height={480}
      />
      {!isReady && (
        <div className="absolute inset-0 flex items-center justify-center text-white text-xs">
          Loading Camera...
        </div>
      )}
    </div>
  );
}
