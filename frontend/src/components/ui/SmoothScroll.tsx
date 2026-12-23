import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

function hasScrollableParent(target: EventTarget | null, deltaY: number): boolean {
  let el = target instanceof HTMLElement ? target : null;
  while (el && el !== document.body && el !== document.documentElement) {
    const style = window.getComputedStyle(el);
    const overflowY = style.overflowY;
    const isScrollable = overflowY === 'auto' || overflowY === 'scroll';
    if (isScrollable && el.scrollHeight > el.clientHeight + 1) {
      const atTop = el.scrollTop <= 0;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
      if ((deltaY < 0 && !atTop) || (deltaY > 0 && !atBottom)) {
        return true;
      }
    }
    el = el.parentElement;
  }
  return false;
}

export const SmoothScroll: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('ayuntra-scroll-reset'));
  }, [pathname]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let rafId: number | null = null;
    let animating = false;

    const getMaxScroll = () =>
      Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    const stopAnimation = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      animating = false;
    };

    const tick = () => {
      const maxScroll = getMaxScroll();
      targetY = Math.min(maxScroll, Math.max(0, targetY));
      const diff = targetY - currentY;

      if (Math.abs(diff) < 0.45) {
        currentY = targetY;
        window.scrollTo({ top: currentY, behavior: 'instant' as ScrollBehavior });
        ScrollTrigger.update();
        stopAnimation();
        return;
      }

      currentY += diff * 0.11;
      window.scrollTo({ top: currentY, behavior: 'instant' as ScrollBehavior });
      ScrollTrigger.update();
      rafId = window.requestAnimationFrame(tick);
    };

    const startAnimation = () => {
      if (!animating) {
        animating = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      if (document.body.style.overflow === 'hidden') return;
      if (hasScrollableParent(e.target, e.deltaY)) return;

      e.preventDefault();

      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 32;
      else if (e.deltaMode === 2) delta *= window.innerHeight * 0.85;

      if (!animating) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }

      targetY = Math.min(getMaxScroll(), Math.max(0, targetY + delta));
      startAnimation();
    };

    const onScroll = () => {
      if (!animating) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
    };

    const onReset = () => {
      stopAnimation();
      currentY = 0;
      targetY = 0;
    };

    const onSmoothTop = () => {
      if (!animating) {
        currentY = window.scrollY;
      }
      targetY = 0;
      startAnimation();
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('ayuntra-scroll-reset', onReset);
    window.addEventListener('ayuntra-scroll-top', onSmoothTop);

    return () => {
      stopAnimation();
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('ayuntra-scroll-reset', onReset);
      window.removeEventListener('ayuntra-scroll-top', onSmoothTop);
    };
  }, []);

  return null;
};
