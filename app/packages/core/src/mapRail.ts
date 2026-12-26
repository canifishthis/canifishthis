/**
 * THE MAP RAIL'S WORDS (owner 2026-10-21): the small stack on the side of the browse maps — Layers only since T48
 * (owner 2026-10-22: Spots is a bottom-bar tab again) — the Spots tab's words, and the sheet a long press on the map
 * raises. One copy, so every surface says the same.
 */

import { latLon } from "./grouped";

/** The rail's buttons: what each is called aloud (an icon alone is a guess, so the name is always said). */
export const MAP_RAIL = {
  /** The rail itself, as a group. */
  label: "Map tools",
  layers: "Layers",
  layersLabel: "Choose layers",
} as const;

/**
 * (T303) MY LOCATION, the rail's button under the zoom: the first tap asks (never before) and shows the blue dot with its
 * accuracy circle, centred; the next follows you; the next stops following. Foreground only; where you are never leaves
 * the device (the map draws it, nothing sends it).
 */
/** (T1315, owner 2026-11-30: "every location service item have the turn it on only when app is open") said by every location line. */
export const LOCATION_WHILE_OPEN = "The app uses your location only while it is open.";

export const MY_LOCATION = {
  label: "My location",
  /** (T982, owner pick 2026-11-21) the one-line card on the map after the open's location ask was dismissed or refused: a tap asks again (or, refused for good, says how to turn it on) */
  offer: "Show my location",
  /** (T2000, proposal) said aloud while the phone looks for the place */
  finding: "Finding your location",
  /** the button's label while the dot is shown and the map is, or is not, following it */
  labelOn: "Follow my location",
  labelFollowing: "Stop following my location",
  /** said when it was refused, or location is switched off: how to turn it on; the button stays usable to retry */
  denied: `Location is off for this app. Turn it on in your device settings, then tap again. ${LOCATION_WHILE_OPEN}`,
  /** (T2060, owner 2026-12-26) the website's own line for `denied`: a browser keeps the switch beside the address, per website */
  deniedWeb: "Location is blocked for this website. Allow it in your browser, next to the address, then tap again.",
  /** a fix did not arrive (no signal, timed out) */
  noFix: `The app could not find your location. Try again outside. Or check that location is on. ${LOCATION_WHILE_OPEN}`,
  /**
   * (T864, owner 2026-11-18; PROPOSAL, the owner picks the words) the fix is outside B.C. and its ~50 km margin (`nearBC`):
   * not used — the map stays on B.C. — and said once per press (once per open for the open's own centring). Also the
   * Spots tab's "At my location" and a spot's "Parking: here", which start nothing from a far fix.
   */
  far: "You are outside British Columbia. This app covers only B.C. waters. The map cannot use your location here. " +
       `The map and the regulations still work. ${LOCATION_WHILE_OPEN}`,
} as const;

/** The Spots tab (T48; the rail's Spots menu before it): your saved spots, and the ways to add one. */
export const SPOTS_MENU = {
  title: "Spots",
  /** (T819 item 11) the header's square Add, always in sight: it opens the ways to add, at the top of the list */
  add: "Add", addLabel: "Add a spot",
  /** (T1315) the add flow's first row: where the phone is, read once (`ADD_SPOT_WORDS.mineDetail`) */
  addMine: "At my location",
  /** Your location cannot be offered: said, so the missing choice is not a mystery. Refused; none on this platform. */
  mineOff: `Location is off for this app. You cannot use At my location. ${LOCATION_WHILE_OPEN}`,
  mineNone: `The app cannot get your location here. You cannot use At my location. ${LOCATION_WHILE_OPEN}`,
  /** The location could not be read (refused, timed out, no fix): said, and nothing is added. */
  noLocation: `The app could not get your location. The app did not add a spot. ${LOCATION_WHILE_OPEN}`,
  /** A row's action besides opening it: the map goes to the spot. */
  show: "Show",
  showLabel: (title: string) => `Show ${title} on the map`,
  /** No spots yet: what a spot is, since this is the only place that says so. */
  emptyTitle: "No spots yet",
  /** (T819 item 15) two plain lines, and where spots are kept (the web's notice says the same: not on the website yet) */
  emptyBody: "Save the places you fish. A spot keeps the water, the day, the river and weather, your notes and your " +
             "photos.\nTap Add at the top, or press and hold the map.\nSpots are saved on this phone and in the phone's backup. " +
             "They are not on the website yet.",
  refresh: "Refresh",
  refreshing: "Refreshing…",
  refreshLabel: "Refresh spots",
  /** (T1732) Refresh was pressed and nothing came: said after the line that offers it. Proposed words, not agreed yet. */
  refreshNone: {
    offline: "You have no connection now. The app gets it when you are back online.",
    failed: "The app could not get it now. Try again later.",
  },
} as const;

/** The sheet a long press on the browse map raises over the provisional pin. Cancel leaves nothing behind. */
export const SPOT_DROP = {
  title: "New spot",
  /** Where the pin is, said as numbers: the one thing every spot keeps. */
  where: (lat: number, lon: number) => latLon({ lat, lon }),
  detail: "Next you name the spot, then add your visit.",
  go: "Continue",
  cancel: "Cancel",
} as const;
