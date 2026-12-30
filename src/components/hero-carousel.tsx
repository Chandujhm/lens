"use client";

import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { heroSlides } from "@/data/catalog";

export function HeroCarousel() {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const prefersReducedMotion = useReducedMotion();
  const slide = heroSlides[active];

  useEffect(() => {
    if (!playing || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % heroSlides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [playing, prefersReducedMotion]);

  function move(direction: number) {
    setActive((current) => (current + direction + heroSlides.length) % heroSlides.length);
  }

  return (
    <section className={`hero hero--${slide.tone}`} aria-roledescription="carousel" aria-label="Siri Glasses featured collection">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          animate={{ opacity: 1 }}
          className="hero__slide"
          exit={{ opacity: 0 }}
          initial={{ opacity: 0 }}
          key={slide.title}
          transition={{ duration: prefersReducedMotion ? 0 : 0.45 }}
        >
          <Image
            alt={slide.imageAlt}
            className="hero__image"
            fill
            loading="eager"
            sizes="(max-width: 760px) 100vw, 100vw"
            src={slide.image}
          />
          <div className="hero__scrim" />
          <div className="hero__content">
            <motion.span
              animate={{ opacity: 1, y: 0 }}
              className="eyebrow hero__eyebrow"
              initial={{ opacity: 0, y: 10 }}
              transition={{ delay: 0.08, duration: 0.36 }}
            >
              <span className="hero__eyebrow-dot" /> {slide.eyebrow}
            </motion.span>
            <motion.h1
              animate={{ opacity: 1, y: 0 }}
              initial={{ opacity: 0, y: 18 }}
              transition={{ delay: 0.14, duration: 0.42 }}
            >
              {slide.title}
            </motion.h1>
            <motion.p
              animate={{ opacity: 1, y: 0 }}
              initial={{ opacity: 0, y: 14 }}
              transition={{ delay: 0.22, duration: 0.38 }}
            >
              {slide.description}
            </motion.p>
            <motion.div
              animate={{ opacity: 1, y: 0 }}
              className="hero__actions"
              initial={{ opacity: 0, y: 12 }}
              transition={{ delay: 0.28, duration: 0.35 }}
            >
              <a className="button button--primary" href={slide.href}>
                {slide.action}<ArrowRight size={17} />
              </a>
              <a className="hero__secondary" href="#interactive-3d">Explore the Siri Studio <ChevronRight size={15} /></a>
            </motion.div>
          </div>
          <div className="hero__caption">
            <span>{String(active + 1).padStart(2, "0")} — {String(heroSlides.length).padStart(2, "0")}</span><i /><small>Made for the way you see the world</small>
          </div>
        </motion.div>
      </AnimatePresence>
      <div className="hero__controls">
        <div className="hero__dots" role="group" aria-label="Choose a featured slide">
          {heroSlides.map((item, index) => (
            <button
              aria-current={index === active}
              aria-label={`Show slide ${index + 1}: ${item.title}`}
              className={index === active ? "is-active" : ""}
              key={item.title}
              onClick={() => setActive(index)}
              type="button"
            >
              <span />
            </button>
          ))}
        </div>
        <button aria-label="Previous slide" className="hero__arrow" onClick={() => move(-1)} type="button"><ChevronLeft size={18} /></button>
        <button aria-label="Next slide" className="hero__arrow" onClick={() => move(1)} type="button"><ChevronRight size={18} /></button>
        <button aria-label={playing ? "Pause carousel" : "Play carousel"} className="hero__arrow hero__pause" onClick={() => setPlaying((state) => !state)} type="button">
          {playing ? <Pause size={15} /> : <Play size={15} />}
        </button>
      </div>
    </section>
  );
}
