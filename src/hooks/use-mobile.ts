"use client";

/** Mobile viewport probe for the sidebar. useSyncExternalStore instead of the
 *  shadcn default's useState-in-effect: this repo's eslint config bans
 *  synchronous setState inside effects (cascading renders), and the external
 *  store is the idiomatic, hydration-safe pattern for matchMedia. */

import * as React from "react"

const MOBILE_BREAKPOINT = 768

function subscribe(callback: () => void) {
  const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
  mql.addEventListener("change", callback)
  return () => mql.removeEventListener("change", callback)
}

function getSnapshot() {
  return window.innerWidth < MOBILE_BREAKPOINT
}

function getServerSnapshot() {
  return false
}

export function useIsMobile() {
  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}