import React, { useRef, useEffect, useState } from 'react';

interface JoystickProps {
  onChange: (speeds: { left: number; right: number }) => void;
  disabled?: boolean;
}

export const Joystick: React.FC<JoystickProps> = ({ onChange, disabled = false }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Refs to store active handlers to avoid staleness without rebuilding listeners
  const disabledRef = useRef(disabled);
  const onChangeRef = useRef(onChange);

  // Instant touch tracking refs (avoids React state render lag timing issues)
  const isDraggingRef = useRef(false);
  const touchIdRef = useRef<number | null>(null);

  // State to manage UI redraw and styling cursors
  const [stickPos, setStickPos] = useState({ x: 0, y: 0 });
  const [cursorGrab, setCursorGrab] = useState(false);

  const maxRadius = 60; // Max drag distance from center
  const baseRadius = 80; // Size of joystick base
  const handleRadius = 30; // Size of joystick knob

  useEffect(() => {
    disabledRef.current = disabled;
    if (disabled) {
      setStickPos({ x: 0, y: 0 });
    }
  }, [disabled]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Redraw joystick on canvas
  const drawJoystick = (x: number, y: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw outer boundary (Base)
    ctx.beginPath();
    ctx.arc(centerX, centerY, baseRadius, 0, Math.PI * 2);
    ctx.fillStyle = disabled ? 'rgba(80, 80, 80, 0.15)' : 'rgba(0, 255, 127, 0.08)';
    ctx.fill();
    ctx.strokeStyle = disabled ? '#555555' : '#00FF7F';
    ctx.lineWidth = 3;
    ctx.shadowBlur = disabled ? 0 : 12;
    ctx.shadowColor = '#00FF7F';
    ctx.stroke();
    ctx.shadowBlur = 0; // reset shadow

    // Inner guide circles
    ctx.beginPath();
    ctx.arc(centerX, centerY, baseRadius * 0.5, 0, Math.PI * 2);
    ctx.strokeStyle = disabled ? 'rgba(80, 80, 80, 0.1)' : 'rgba(0, 255, 127, 0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Draw joystick handle (Knob)
    const handleX = centerX + x;
    const handleY = centerY + y;

    const grad = ctx.createRadialGradient(
      handleX - 5, handleY - 5, 2,
      handleX, handleY, handleRadius
    );
    if (disabled) {
      grad.addColorStop(0, '#888888');
      grad.addColorStop(1, '#444444');
    } else {
      grad.addColorStop(0, '#a3ffce');
      grad.addColorStop(0.3, '#00FF7F');
      grad.addColorStop(1, '#009d4c');
    }

    ctx.beginPath();
    ctx.arc(handleX, handleY, handleRadius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.shadowBlur = disabled ? 0 : 15;
    ctx.shadowColor = disabled ? 'transparent' : 'rgba(0, 255, 127, 0.5)';
    ctx.fill();
    ctx.strokeStyle = '#1e1e24';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.shadowBlur = 0;
  };

  // Convert joystick position to Left & Right motor power
  const processInput = (x: number, y: number) => {
    if (disabledRef.current) {
      onChangeRef.current({ left: 0, right: 0 });
      return;
    }

    // Normalize inputs relative to maxRadius
    const normalX = x / maxRadius;
    const normalY = -y / maxRadius; // invert Y for standard forward

    // Differential steering logic
    let left = normalY + normalX;
    let right = normalY - normalX;

    // Clamp values between -1.0 and 1.0
    left = Math.max(-1, Math.min(1, left));
    right = Math.max(-1, Math.min(1, right));

    // Convert to 8-bit motor speed (-255 to 255)
    const deadzone = 0.12;
    const leftSpeed = Math.abs(left) < deadzone ? 0 : Math.round(left * 255);
    const rightSpeed = Math.abs(right) < deadzone ? 0 : Math.round(right * 255);

    onChangeRef.current({ left: leftSpeed, right: rightSpeed });
  };

  useEffect(() => {
    drawJoystick(stickPos.x, stickPos.y);
  }, [stickPos, disabled]);

  const handleStart = (clientX: number, clientY: number) => {
    if (disabledRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const touchX = clientX - (rect.left + rect.width / 2);
    const touchY = clientY - (rect.top + rect.height / 2);

    setCursorGrab(true);

    const dist = Math.sqrt(touchX * touchX + touchY * touchY);
    if (dist <= maxRadius) {
      setStickPos({ x: touchX, y: touchY });
      processInput(touchX, touchY);
    } else {
      const angle = Math.atan2(touchY, touchX);
      const clampedX = Math.cos(angle) * maxRadius;
      const clampedY = Math.sin(angle) * maxRadius;
      setStickPos({ x: clampedX, y: clampedY });
      processInput(clampedX, clampedY);
    }
  };

  const handleMove = (clientX: number, clientY: number) => {
    if (disabledRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const touchX = clientX - (rect.left + rect.width / 2);
    const touchY = clientY - (rect.top + rect.height / 2);

    const dist = Math.sqrt(touchX * touchX + touchY * touchY);
    if (dist <= maxRadius) {
      setStickPos({ x: touchX, y: touchY });
      processInput(touchX, touchY);
    } else {
      const angle = Math.atan2(touchY, touchX);
      const clampedX = Math.cos(angle) * maxRadius;
      const clampedY = Math.sin(angle) * maxRadius;
      setStickPos({ x: clampedX, y: clampedY });
      processInput(clampedX, clampedY);
    }
  };

  const handleEnd = () => {
    setCursorGrab(false);
    setStickPos({ x: 0, y: 0 });
    processInput(0, 0);
  };

  // Mouse Handlers (Desktop Testing)
  const onMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (disabledRef.current) return;
    isDraggingRef.current = true;
    handleStart(e.clientX, e.clientY);
  };

  const onMouseMove = (e: MouseEvent) => {
    if (!isDraggingRef.current) return;
    handleMove(e.clientX, e.clientY);
  };

  const onMouseUp = () => {
    if (isDraggingRef.current) {
      isDraggingRef.current = false;
      handleEnd();
    }
  };

  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => onMouseMove(e);
    const handleGlobalMouseUp = () => onMouseUp();

    window.addEventListener('mousemove', handleGlobalMouseMove);
    window.addEventListener('mouseup', handleGlobalMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, []);

  // Bulletproof Touch Listener attachment (forces passive: false to block swipe navigation)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onTouchStart = (e: TouchEvent) => {
      if (disabledRef.current) return;
      if (e.cancelable) e.preventDefault(); // Prevents swipe-to-go-back & pull-to-refresh
      
      const touch = e.changedTouches[0];
      isDraggingRef.current = true;
      touchIdRef.current = touch.identifier;
      
      handleStart(touch.clientX, touch.clientY);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!isDraggingRef.current) return;
      if (e.cancelable) e.preventDefault(); // Lock screen scrolling/pinching
      
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (touch.identifier === touchIdRef.current) {
          handleMove(touch.clientX, touch.clientY);
          break;
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!isDraggingRef.current) return;
      
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (touch.identifier === touchIdRef.current) {
          isDraggingRef.current = false;
          touchIdRef.current = null;
          handleEnd();
          break;
        }
      }
    };

    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', onTouchEnd, { passive: false });

    return () => {
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      canvas.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', margin: '20px 0' }}>
      <canvas
        ref={canvasRef}
        width={baseRadius * 2 + 40}
        height={baseRadius * 2 + 40}
        style={{
          touchAction: 'none',
          cursor: disabled ? 'not-allowed' : cursorGrab ? 'grabbing' : 'grab',
        }}
        onMouseDown={onMouseDown}
      />
    </div>
  );
};
