'use client';

import { useRef, useState } from 'react';
import StarMark from '@/components/ui/StarMark';
import { t } from '@/lib/i18n';

// A full swipe across the card is a little more than half a turn.
const DEGREES_PER_PIXEL = 0.6;

// The plain reverse, for a card with no photo of that side.
function Blank({ back }) {
  return (
    <div className={`grid size-full place-items-center ${back ? 'bg-ocean' : 'bg-blush'}`}>
      <StarMark className={`size-16 ${back ? 'text-sun' : 'text-sleeve-mark'}`} />
    </div>
  );
}

// A card that is turned by tapping it or dragging it sideways. `turns` counts
// half turns, so the card keeps rotating the way it was pushed.
export default function FlipCard({ name, front, back, turns, onTurn }) {
  const [drag, setDrag] = useState(0);
  const [held, setHeld] = useState(false);
  const start = useRef(null);
  const moved = useRef(false);
  const showingBack = Math.abs(turns % 2) === 1;

  function down(event) {
    if (event.button !== 0) return;
    start.current = event.clientX;
    moved.current = false;
    setHeld(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event) {
    if (start.current === null) return;
    const distance = event.clientX - start.current;
    if (Math.abs(distance) > 6) moved.current = true;
    if (moved.current) setDrag(Math.max(-180, Math.min(180, distance * DEGREES_PER_PIXEL)));
  }

  // Past a quarter turn it falls onto the other side, otherwise it springs back.
  function release(settle) {
    if (start.current === null) return;
    start.current = null;
    if (settle && Math.abs(drag) > 60) onTurn(turns + Math.sign(drag));
    setDrag(0);
    setHeld(false);
  }

  const face = (src, side, hidden) => (
    <div
      className={`absolute inset-0 overflow-hidden rounded-3xl bg-surface [backface-visibility:hidden] ${
        side === 'back' ? '[transform:rotateY(180deg)]' : ''
      }`}
      aria-hidden={hidden}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- private image
        <img src={src} alt={`${name}, ${t(side)}`} draggable={false} className="size-full object-cover" />
      ) : (
        <Blank back={side === 'back'} />
      )}
    </div>
  );

  return (
    <button
      type="button"
      aria-label={t('Turn {name} over. Showing the {side}.', { name, side: showingBack ? t('back') : t('front') })}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={() => release(true)}
      onPointerCancel={() => release(false)}
      // A drag ends with a click too, which must not turn the card again.
      onClick={(event) => {
        if (event.detail === 0 || !moved.current) onTurn(turns + 1);
      }}
      // Vertical swipes still scroll the page.
      className="block aspect-[2/3] w-full cursor-grab touch-pan-y select-none rounded-3xl [perspective:1200px] active:cursor-grabbing"
    >
      <div
        className={`relative size-full rounded-3xl shadow-lift [transform-style:preserve-3d] ${
          held ? '' : 'transition-transform duration-500 ease-[cubic-bezier(0.3,1.4,0.5,1)]'
        }`}
        style={{ transform: `rotateY(${turns * 180 + drag}deg) scale(${held ? 1.03 : 1})` }}
      >
        {face(front, 'front', showingBack)}
        {face(back, 'back', !showingBack)}
      </div>
    </button>
  );
}
